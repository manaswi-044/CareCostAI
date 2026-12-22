FROM node:20-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY package.json package-lock.json* ./
RUN npm install --omit=dev

COPY server.js ./
COPY server ./server
COPY stitch_carecost_ai ./stitch_carecost_ai

EXPOSE 8080

CMD ["node", "server.js"]
