# One image, two binaries: /mmf (match function) and /director.
FROM golang:1.26-bookworm AS build
WORKDIR /src
COPY go.mod go.sum* ./
RUN go mod download
COPY . .
RUN go mod tidy && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/mmf ./cmd/mmf \
 && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/director ./cmd/director

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/ /
ENTRYPOINT ["/mmf"]
