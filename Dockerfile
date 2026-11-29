FROM python:3.13-alpine
WORKDIR /app
COPY server.py ./
COPY static ./static
COPY config/*.esempio.json ./config/
ENV PORT=8080 PYTHONUNBUFFERED=1
EXPOSE 8080
VOLUME ["/app/config", "/app/data"]
CMD ["python", "-u", "server.py"]
