FROM node:20-slim AS build

WORKDIR /app

ARG VITE_API_BASE_URL=http://localhost:8000
ARG VITE_MAP_DEFAULT_LAT=20.5937
ARG VITE_MAP_DEFAULT_LNG=78.9629
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_MAP_DEFAULT_LAT=${VITE_MAP_DEFAULT_LAT}
ENV VITE_MAP_DEFAULT_LNG=${VITE_MAP_DEFAULT_LNG}

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.27-alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 5173

CMD ["nginx", "-g", "daemon off;"]
