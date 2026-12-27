// Package profiles defines the 5v5 match profiles shared by the match function and the director.
// One profile per region: its pool keeps only tickets whose measured RTT to that region is low.
package profiles

import (
	"os"
	"regexp"
	"strconv"
	"strings"

	"open-match.dev/open-match/pkg/pb"
)

const (
	ModeTag         = "mode.5v5"
	TeamSize        = 5
	PlayersPerMatch = TeamSize * 2
)

// Regions comes from REGIONS="asia-southeast1,asia-northeast1,europe-west1,us-east1,us-west1".
func Regions() []string {
	raw := os.Getenv("REGIONS")
	if raw == "" {
		raw = "asia-southeast1"
	}
	var out []string
	seen := map[string]bool{}
	valid := regexp.MustCompile("^[a-z0-9-]{2,32}$")
	for _, r := range strings.Split(raw, ",") {
		if r = strings.TrimSpace(r); valid.MatchString(r) && !seen[r] {
			seen[r] = true
			out = append(out, r)
		}
	}
	return out
}

// MaxLatencyMs is the RTT ceiling for a ticket to join a region's pool (default 60 ms).
func MaxLatencyMs() float64 {
	if v, err := strconv.ParseFloat(os.Getenv("MAX_LATENCY_MS"), 64); err == nil && v >= 1 && v <= 999 {
		return v
	}
	return 60
}

func LatencyArg(region string) string { return "latency-" + region }

// RegionOf returns the region a profile was built for.
func RegionOf(p *pb.MatchProfile) string { return strings.TrimPrefix(p.GetName(), "5v5-") }

func Build() []*pb.MatchProfile {
	var out []*pb.MatchProfile
	for _, region := range Regions() {
		out = append(out, &pb.MatchProfile{
			Name: "5v5-" + region,
			Pools: []*pb.Pool{{
				Name:              "pool-" + region,
				TagPresentFilters: []*pb.TagPresentFilter{{Tag: ModeTag}, {Tag: "preferred." + region}},
				DoubleRangeFilters: []*pb.DoubleRangeFilter{{
					DoubleArg: LatencyArg(region),
					Min:       1,
					Max:       MaxLatencyMs(),
				}},
			}},
		})
	}
	return out
}
