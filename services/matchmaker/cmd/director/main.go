// Director: every tick, fetches 5v5 matches per region from Open Match, allocates a room on a
// GameServer in that region through Agones (high-density: `rooms` counter), and assigns the
// tickets the server's host:port. If allocation fails the tickets are released back to the pool.
package main

import (
	"context"
	"fmt"
	"io"
	"log"
	"os"
	"strconv"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
	metav1 "k8s.io/apimachinery/pkg/apis/meta/v1"
	"k8s.io/client-go/rest"

	agonesv1 "agones.dev/agones/pkg/apis/agones/v1"
	allocationv1 "agones.dev/agones/pkg/apis/allocation/v1"
	"agones.dev/agones/pkg/client/clientset/versioned"

	"grandline/matchmaker/internal/profiles"
	"open-match.dev/open-match/pkg/pb"
)

func main() {
	backendAddr := getenv("OM_BACKEND_ADDR", "open-match-backend.open-match.svc.cluster.local:50505")
	mmfHost := getenv("MMF_HOST", "grandline-mmf.grandline.svc.cluster.local")
	mmfPort, _ := strconv.Atoi(getenv("MMF_PORT", "50502"))
	namespace := getenv("GAMESERVER_NAMESPACE", "grandline")
	interval, _ := time.ParseDuration(getenv("TICK", "1s"))

	conn, err := grpc.NewClient(backendAddr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		log.Fatalf("backend dial: %v", err)
	}
	defer conn.Close()
	be := pb.NewBackendServiceClient(conn)

	cfg, err := rest.InClusterConfig()
	if err != nil {
		log.Fatalf("in-cluster config: %v", err)
	}
	agones, err := versioned.NewForConfig(cfg)
	if err != nil {
		log.Fatalf("agones client: %v", err)
	}

	fn := &pb.FunctionConfig{Host: mmfHost, Port: int32(mmfPort), Type: pb.FunctionConfig_GRPC}
	log.Printf("director: regions=%v tick=%s", profiles.Regions(), interval)
	if interval < 100*time.Millisecond {
		log.Fatal("TICK must be at least 100ms")
	}
	// One independent loop per configured region. Each ticket carries exactly
	// one preferred region tag, so concurrent profiles cannot reserve it twice.
	for _, p := range profiles.Build() {
		go func(profile *pb.MatchProfile) {
			ticker := time.NewTicker(interval)
			defer ticker.Stop()
			for range ticker.C {
				if err := runProfile(be, agones, namespace, fn, profile); err != nil {
					log.Printf("profile %s: %v", profile.GetName(), err)
				}
			}
		}(p)
	}
	select {}
}

func runProfile(be pb.BackendServiceClient, ag *versioned.Clientset, ns string, fn *pb.FunctionConfig, p *pb.MatchProfile) error {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	stream, err := be.FetchMatches(ctx, &pb.FetchMatchesRequest{Config: fn, Profile: p})
	if err != nil {
		return err
	}
	region := profiles.RegionOf(p)
	for {
		resp, err := stream.Recv()
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return err
		}
		m := resp.GetMatch()
		ids := make([]string, 0, len(m.GetTickets()))
		for _, t := range m.GetTickets() {
			ids = append(ids, t.GetId())
		}
		if len(ids) != profiles.PlayersPerMatch {
			log.Printf("wrong roster size %d for %s", len(ids), m.GetMatchId())
			releaseTickets(be, ids)
			continue
		}
		allocationCtx, stopAllocation := context.WithTimeout(ctx, 2*time.Second)
		addr, err := allocateRoom(allocationCtx, ag, ns, region)
		stopAllocation()
		if err != nil {
			log.Printf("allocate %s in %s: %v (releasing tickets)", m.GetMatchId(), region, err)
			releaseTickets(be, ids)
			continue
		}
		_, err = be.AssignTickets(ctx, &pb.AssignTicketsRequest{Assignments: []*pb.AssignmentGroup{{
			TicketIds:  ids,
			Assignment: &pb.Assignment{Connection: addr},
		}}})
		if err != nil {
			log.Printf("assign %s: %v", m.GetMatchId(), err)
			continue
		}
		log.Printf("match %s -> %s (%s)", m.GetMatchId(), addr, region)
	}
}

// Fetch may already have timed out when allocation fails.
func releaseTickets(be pb.BackendServiceClient, ids []string) {
	if len(ids) == 0 {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if _, err := be.ReleaseTickets(ctx, &pb.ReleaseTicketsRequest{TicketIds: ids}); err != nil {
		log.Printf("release tickets: %v", err)
	}
}

// allocateRoom reserves one room: prefer an already-Allocated server in the region with spare
// `rooms` capacity (packing), else a Ready one. The `rooms` counter is incremented atomically.
func allocateRoom(ctx context.Context, ag *versioned.Clientset, ns, region string) (string, error) {
	allocated := agonesv1.GameServerStateAllocated
	ready := agonesv1.GameServerStateReady
	labels := metav1.LabelSelector{MatchLabels: map[string]string{"region": region}}
	roomFree := map[string]allocationv1.CounterSelector{"rooms": {MinAvailable: 1}}
	inc, one := "Increment", int64(1)
	gsa := &allocationv1.GameServerAllocation{
		Spec: allocationv1.GameServerAllocationSpec{
			Selectors: []allocationv1.GameServerSelector{
				{LabelSelector: labels, GameServerState: &allocated, Counters: roomFree},
				{LabelSelector: labels, GameServerState: &ready, Counters: roomFree},
			},
			Counters: map[string]allocationv1.CounterAction{"rooms": {Action: &inc, Amount: &one}},
		},
	}
	res, err := ag.AllocationV1().GameServerAllocations(ns).Create(ctx, gsa, metav1.CreateOptions{})
	if err != nil {
		return "", err
	}
	if res.Status.State != allocationv1.GameServerAllocationAllocated || len(res.Status.Ports) == 0 {
		return "", fmt.Errorf("no capacity (%s)", res.Status.State)
	}
	return fmt.Sprintf("%s:%d", res.Status.Address, res.Status.Ports[0].Port), nil
}

func getenv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}
