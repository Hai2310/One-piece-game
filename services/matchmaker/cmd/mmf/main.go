// Match function: groups 10 tickets of one region pool into a 5v5 match, oldest eligible tickets first.
package main

import (
	"fmt"
	"log"
	"net"
	"os"
	"sort"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"

	"grandline/matchmaker/internal/profiles"
	"open-match.dev/open-match/pkg/matchfunction"
	"open-match.dev/open-match/pkg/pb"
)

type server struct {
	pb.UnimplementedMatchFunctionServer
	query pb.QueryServiceClient
}

func (s *server) Run(req *pb.RunRequest, stream pb.MatchFunction_RunServer) error {
	p := req.GetProfile()
	region := profiles.RegionOf(p)
	pools, err := matchfunction.QueryPools(stream.Context(), s.query, p.GetPools())
	if err != nil {
		return err
	}
	for poolName, tickets := range pools {
		arg := profiles.LatencyArg(region)
		sort.SliceStable(tickets, func(i, j int) bool {
			a, b := tickets[i].GetCreateTime(), tickets[j].GetCreateTime()
			if a.GetSeconds() != b.GetSeconds() {
				return a.GetSeconds() < b.GetSeconds()
			}
			return tickets[i].GetSearchFields().GetDoubleArgs()[arg] < tickets[j].GetSearchFields().GetDoubleArgs()[arg]
		})
		for n := 0; n+profiles.PlayersPerMatch <= len(tickets); n += profiles.PlayersPerMatch {
			group := tickets[n : n+profiles.PlayersPerMatch]
			match := &pb.Match{
				MatchId:       fmt.Sprintf("%s-%s-%d-%d", p.GetName(), poolName, time.Now().UnixNano(), n),
				MatchProfile:  p.GetName(),
				MatchFunction: "grandline-5v5",
				Tickets:       group,
			}
			if err := stream.Send(&pb.RunResponse{Proposal: match}); err != nil {
				return err
			}
		}
	}
	return nil
}

func main() {
	queryAddr := getenv("OM_QUERY_ADDR", "open-match-query.open-match.svc.cluster.local:50503")
	conn, err := grpc.NewClient(queryAddr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		log.Fatalf("query dial: %v", err)
	}
	defer conn.Close()

	lis, err := net.Listen("tcp", ":"+getenv("PORT", "50502"))
	if err != nil {
		log.Fatalf("listen: %v", err)
	}
	g := grpc.NewServer()
	pb.RegisterMatchFunctionServer(g, &server{query: pb.NewQueryServiceClient(conn)})
	log.Printf("grandline 5v5 match function on %s (regions=%v, max=%vms)", lis.Addr(), profiles.Regions(), profiles.MaxLatencyMs())
	log.Fatal(g.Serve(lis))
}

func getenv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}
