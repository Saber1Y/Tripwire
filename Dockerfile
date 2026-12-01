# The indexer: watches both chains and serves the JSON API the web app reads.
# Build from the repository root (it needs contracts/deployments/tripwire.json for addresses and start blocks).
FROM node:24-slim

WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY indexer/package.json indexer/
RUN pnpm install --filter @tripwire/indexer --prod --frozen-lockfile

COPY indexer/src indexer/src
COPY contracts/deployments/tripwire.json contracts/deployments/tripwire.json

# Mount a volume at /data so the index survives restarts; without one it rebuilds from the chain on start.
ENV INDEXER_DB=/data/tripwire.sqlite
ENV PORT=8080
EXPOSE 8080

# Runs as the image's default user: platform volumes (Zeabur, Railway) are usually mounted root-owned, and the
# process only needs to write its own database there.
CMD ["node", "indexer/src/main.ts"]
