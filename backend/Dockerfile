FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY server.mjs ./
COPY scanner ./scanner
COPY tests ./tests

ENV NODE_ENV=production
ENV PORT=8787
ENV ENABLE_AUTONOMOUS_WORKER=true
ENV TELEGRAM_POLLING_ENABLED=true

EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1

CMD ["node", "server.mjs"]
