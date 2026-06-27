FROM node:20-slim

# openssl for Prisma; python3+pip for garmindb; make+g++ for better-sqlite3 native addon
RUN apt-get update && apt-get install -y openssl python3 python3-pip make g++ && rm -rf /var/lib/apt/lists/*
RUN pip3 install --break-system-packages garmindb

WORKDIR /app

# Install deps first (layer-cached until package.json changes)
COPY package.json package-lock.json* ./
RUN npm install

COPY . .

# Generate Prisma client for this platform
RUN node_modules/.bin/prisma generate

RUN npm run build

# Build MCP server
WORKDIR /app/mcp-server
COPY mcp-server/package.json mcp-server/package-lock.json* ./
RUN npm install
RUN npm run build

WORKDIR /app
EXPOSE 3000 3002
ENV NODE_ENV=production

CMD ["sh", "-c", "node_modules/.bin/prisma db push --accept-data-loss && (node mcp-server/dist/index.js & node_modules/.bin/next start -p 3000)"]
