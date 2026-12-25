# One container serves the web client and the multiplayer server on the same port.
FROM node:24-slim
WORKDIR /app
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build
ENV NODE_ENV=production HOST=0.0.0.0 PORT=2567 DATA_DIR=/data
# Mount a persistent volume here, or saved tables are lost when the container is replaced.
RUN mkdir /data && chown node /data
USER node
EXPOSE 2567
CMD ["node", "apps/server/src/main.ts"]
