FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
COPY test ./test

EXPOSE 3000

# Node runs directly, so the stop signal reaches the app and not npm.
CMD ["node", "-r", "ts-node/register", "src/main.ts"]
