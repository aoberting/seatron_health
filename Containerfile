FROM docker.io/library/node:24-slim
ENV NODE_ENV=production
WORKDIR /srv/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY server/*.js ./
COPY server/migrations ./migrations
COPY app /srv/app
USER node
EXPOSE 8080
CMD ["node", "main.js"]
