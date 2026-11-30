# Grafana K6 Performance Testing

## GitHub Actions

[![K6 Performance Testing](https://github.com/GabrielMacielZavarize/k6-performance-testing/actions/workflows/node.js.yml/badge.svg)](https://github.com/GabrielMacielZavarize/k6-performance-testing/actions/workflows/node.js.yml)

## API testada

API pública da **Atlética Covil do Mineiro**, ambiente de homologação:
`https://homolog.atleticacovildomineiro.com.br` (documentação em `/rotas` e `/api/openapi.json`).

Cada usuário virtual (VU) executa, a cada iteração:

| Grupo    | Requisição                  | Métrica            |
| -------- | --------------------------- | ------------------ |
| Eventos  | `GET /api/eventos`          | `get_eventos`      |
| Eventos  | `GET /api/eventos/{slug}`   | `get_evento_slug`  |
| Produtos | `GET /api/produtos`         | `get_produtos`     |
| Produtos | `GET /api/produtos/{slug}`  | `get_produto_slug` |

Os slugs são buscados uma vez no `setup()` e sorteados a cada iteração.

## Cenário de carga (stages)

| Trecho      | Duração | VUs     |
| ----------- | ------- | ------- |
| Aquecimento | 30s     | 7       |
| Rampa       | 60s     | 7 → 46  |
| Rampa       | 60s     | 46 → 92 |
| Pico        | 30s     | 92      |
| Descida     | 30s     | 92 → 0  |
| **Total**   | **3m30s** | **início 7, máximo 92** |

## Thresholds

- `http_req_duration: p(90) < 6800ms` — 90% das respostas abaixo de 6800ms
- `http_req_failed: rate < 0.25` — menos de 25% das requisições com erro

## Getting Started

In order to execute this project you must follow the steps below:

1. Install [Node JS](https://nodejs.org/) (version >= 22.x)
1. Install [Grafana K6](https://dl.k6.io/msi/k6-latest-amd64.msi)
1. Run `npm i --save-dev` to install all the project dependencies
1. Run `npm run ci` to execute the entire test suite

To point the test at another environment: `k6 run -e BASE_URL=https://... src/tests/Tests.spec.js`.

All execution reports can be found in `src/output`. In GitHub Actions they are uploaded as the `k6-report` artifact of each run.
