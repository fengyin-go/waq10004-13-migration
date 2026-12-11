.PHONY: install frontend build serve serve-deploy test typecheck

install:
	cd frontend && npm ci

frontend:
	cd frontend && npm run dev

build:
	cd frontend && npm run build

# 托管装配后的站点根（旧根发布 / 与分站 /ranger/ 同站共存），默认 127.0.0.1:8000
serve:
	cd frontend && npm run serve

# 仅托管分站独立部署目录 deploy/ranger 的上一级 deploy/（/ranger/ 子路径），端口 8001
serve-deploy:
	cd frontend && npm run serve:deploy

test:
	cd frontend && npm test

typecheck:
	cd frontend && npm run typecheck
