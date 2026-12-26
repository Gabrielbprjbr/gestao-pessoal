# Gestão Pessoal

Aplicação para organizar a vida pessoal: tarefas, finanças e hábitos, em um só lugar.

## Como abrir

Dê dois cliques em `index.html`. Ele abre direto no navegador, sem instalar nada.

## Estrutura

```
gestao-pessoal/
├── index.html      Estrutura da página e menu
├── css/
│   └── styles.css  Aparência (cores, layout, celular)
├── js/
│   └── app.js      Navegação entre as seções
└── README.md
```

## Situação atual

- Base pronta: menu lateral, navegação entre as seções e layout para celular.
- Módulos ainda em construção: Painel, Tarefas, Finanças e Hábitos.

## Decisões desta fase

- Tecnologia: HTML, CSS e JavaScript puros, sem instalação e sem etapa de build.
- Armazenamento: ainda não definido. A primeira versão de dados pode ficar no próprio navegador. Se quiser usar o mesmo sistema no celular e no computador, dá para ligar depois ao Supabase, que você já usa em outros projetos.
