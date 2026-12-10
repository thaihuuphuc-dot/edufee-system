FROM node:22-bookworm-slim

# Cài đặt TeX Live (tkz-euclide, fillbetween, tiếng Việt) và dvisvgm
RUN apt-get update && apt-get install -y --no-install-recommends \
    texlive-latex-base \
    texlive-latex-extra \
    texlive-pictures \
    texlive-plain-generic \
    texlive-lang-other \
    dvisvgm \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Cài đặt thư viện Backend
COPY package*.json ./
RUN npm install

# Cài đặt và build giao diện Frontend
COPY client/package*.json ./client/
RUN npm install --prefix client
COPY . .
RUN npm run build --prefix client

EXPOSE 3000
CMD ["node", "server.js"]