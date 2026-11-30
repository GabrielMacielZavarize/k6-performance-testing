import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/latest/dist/bundle.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';
import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

// API pública da Atlética Covil do Mineiro (ambiente de homologação).
// Pode ser trocada sem mexer no código: k6 run -e BASE_URL=https://... src/tests/Tests.spec.js
const BASE_URL =
  __ENV.BASE_URL || 'https://homolog.atleticacovildomineiro.com.br';

const OK = 200;

export const listarEventosDuration = new Trend('get_eventos', true);
export const detalharEventoDuration = new Trend('get_evento_slug', true);
export const listarProdutosDuration = new Trend('get_produtos', true);
export const detalharProdutoDuration = new Trend('get_produto_slug', true);
export const RateContentOK = new Rate('content_OK');

export const options = {
  // Rampa: começa com 7 VUs, chega ao máximo de 92 VUs e soma 3m30s (210s).
  vus: 7,
  stages: [
    { duration: '30s', target: 7 }, //   0s -  30s: aquecimento com 7 VUs
    { duration: '60s', target: 46 }, //  30s -  90s: sobe para 46 VUs
    { duration: '60s', target: 92 }, //  90s - 150s: sobe até o pico de 92 VUs
    { duration: '30s', target: 92 }, // 150s - 180s: sustenta 92 VUs
    { duration: '30s', target: 0 } //   180s - 210s: desaceleração
  ],
  thresholds: {
    // 90% das respostas abaixo de 6800ms
    http_req_duration: ['p(90)<6800'],
    // Menos de 25% das requisições com erro
    http_req_failed: ['rate<0.25']
  }
};

const params = {
  headers: {
    Accept: 'application/json'
  }
};

function slugs(path, key) {
  const res = http.get(`${BASE_URL}${path}`, params);
  if (res.status !== OK) {
    return [];
  }
  return (res.json(key) || []).map(item => item.slug);
}

// Executa uma vez antes da carga: busca os slugs reais para os testes de detalhe.
export function setup() {
  return {
    eventos: slugs('/api/eventos', 'eventos'),
    produtos: slugs('/api/produtos', 'produtos')
  };
}

function sortear(lista) {
  return lista[Math.floor(Math.random() * lista.length)];
}

function getJson(path, trend, nome, chave) {
  const res = http.get(`${BASE_URL}${path}`, params);

  trend.add(res.timings.duration);
  RateContentOK.add(res.status === OK);

  check(res, {
    [`${nome} - Status 200`]: r => r.status === OK,
    [`${nome} - Retorna JSON`]: r =>
      (r.headers['Content-Type'] || '').includes('application/json'),
    [`${nome} - Corpo contém "${chave}"`]: r =>
      r.status === OK && r.json(chave) !== undefined
  });

  return res;
}

export function handleSummary(data) {
  return {
    './src/output/index.html': htmlReport(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true })
  };
}

export default function (data) {
  group('Eventos', () => {
    getJson('/api/eventos', listarEventosDuration, 'GET Eventos', 'eventos');

    if (data.eventos.length > 0) {
      getJson(
        `/api/eventos/${sortear(data.eventos)}`,
        detalharEventoDuration,
        'GET Evento por slug',
        'slug'
      );
    }
  });

  group('Produtos', () => {
    getJson(
      '/api/produtos',
      listarProdutosDuration,
      'GET Produtos',
      'produtos'
    );

    if (data.produtos.length > 0) {
      getJson(
        `/api/produtos/${sortear(data.produtos)}`,
        detalharProdutoDuration,
        'GET Produto por slug',
        'slug'
      );
    }
  });

  sleep(1);
}
