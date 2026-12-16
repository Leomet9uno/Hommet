FROM mirror.gcr.io/library/python:3.13-alpine
LABEL org.opencontainers.image.title="Hommet" \
      org.opencontainers.image.description="A beautiful, lightweight homescreen for your home lab" \
      org.opencontainers.image.source="https://github.com/Leomet9uno/Hommet" \
      org.opencontainers.image.licenses="MIT"
RUN apk add --no-cache tzdata openssh-client
WORKDIR /app
COPY server.py ./
COPY static ./static
COPY extra ./extra
COPY config/*.example.json ./config/
ENV PORT=8080 PYTHONUNBUFFERED=1
EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/health" || exit 1
VOLUME ["/app/config", "/app/data"]
CMD ["python", "-u", "server.py"]
