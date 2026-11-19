# Production Dockerfile for Tumutendereze SDA Music (Google Cloud Run ready)
FROM node:22-alpine AS build

WORKDIR /app

# Copy package manifest and install dependencies
COPY package*.json ./
RUN npm install --no-audit --no-fund

# Copy application source code
COPY . .

# Build Vite client production bundle
RUN npm run build

# Production runtime image
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund && mkdir -p /app/uploads/videos /app/uploads/images

# Copy built frontend assets, server, and public resources
COPY --from=build /app/dist ./dist
COPY --from=build /app/server.ts ./server.ts
COPY --from=build /app/firebase-applet-config.json ./firebase-applet-config.json
COPY --from=build /app/public ./public
COPY --from=build /app/tsconfig.json ./tsconfig.json

# Expose Cloud Run HTTP port
EXPOSE 3000

# Start Express server directly with bundled tsx binary
CMD ["./node_modules/.bin/tsx", "server.ts"]
