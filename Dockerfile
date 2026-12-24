FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY public ./public
COPY server ./server
RUN mkdir data && chown node data
USER node
ENV PORT=8080 DB_FILE=/app/data/pool.db
EXPOSE 8080
VOLUME /app/data
CMD ["node", "server/node.js"]
