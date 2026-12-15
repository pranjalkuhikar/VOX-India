FROM node:20-alpine AS build
WORKDIR /app
COPY . .
RUN npm install
RUN npm run build

FROM node:20-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app /app
EXPOSE 4000
CMD ["npm", "--workspace", "@vox/server", "run", "start"]

FROM nginx:1.27-alpine AS web
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/customer/dist /usr/share/nginx/html/customer
COPY --from=build /app/apps/workspace/dist /usr/share/nginx/html/workspace
COPY --from=build /app/apps/admin/dist /usr/share/nginx/html/admin
EXPOSE 80
