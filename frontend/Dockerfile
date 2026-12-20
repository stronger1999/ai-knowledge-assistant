FROM node:24-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 API_URL=http://backend:8000
COPY package*.json ./
RUN npm ci
COPY app app
COPY public public
COPY next.config.mjs tsconfig.json ./
RUN npm run build
USER node
CMD ["npm","start"]
