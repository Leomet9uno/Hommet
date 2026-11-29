FROM python:3.13-alpine
LABEL org.opencontainers.image.title="Hommet" \
      org.opencontainers.image.description="A beautiful, lightweight homescreen for your home lab" \
      org.opencontainers.image.source="https://github.com/Leomet9uno/Hommet" \
      org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY server.py ./
COPY static ./static
COPY extra ./extra
COPY config/*.example.json ./config/
ENV PORT=8080 PYTHONUNBUFFERED=1
EXPOSE 8080
VOLUME ["/app/config", "/app/data"]
CMD ["python", "-u", "server.py"]
