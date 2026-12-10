FROM oven/bun:1.4.5 AS bun
FROM mcr.microsoft.com/playwright:v1.64.1-noble
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /e2e
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY *.ts ./
CMD ["./node_modules/.bin/playwright", "test"]
