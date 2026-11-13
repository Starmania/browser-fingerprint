FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY *.go ./
COPY web ./web
COPY reference ./reference
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/browser-fingerprint . \
 && mkdir -p /out/data

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/browser-fingerprint /browser-fingerprint
# The ACME cache. Created here so a fresh named volume inherits nonroot ownership.
COPY --from=build --chown=65532:65532 /out/data /data
EXPOSE 8443
ENTRYPOINT ["/browser-fingerprint"]
