/*
 * Cardápio online -> pedido pelo WhatsApp.
 * Sem backend e sem banco: o cardápio vem de js/cardapio.js e a sacola fica no navegador.
 */
(() => {
  "use strict";

  const P = window.PIZZARIA;
  const C = window.CARDAPIO;

  // ---------- utilitários ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const byId = (lista, id) => lista.find((x) => x.id === id);
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const brl = (cents) =>
    (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/ /g, " ");
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const fracao = (n) => ({ 1: "", 2: "½ ", 3: "⅓ ", 4: "¼ " })[n] ?? `1/${n} `;

  const store = {
    get(chave, padrao) {
      try {
        const v = localStorage.getItem(chave);
        return v ? JSON.parse(v) : padrao;
      } catch {
        return padrao;
      }
    },
    set(chave, valor) {
      try {
        localStorage.setItem(chave, JSON.stringify(valor));
      } catch {
        /* navegador sem armazenamento: segue sem salvar */
      }
    },
  };

  let toastTimer;
  function toast(msg) {
    const el = $("#toast");
    // um dialog aberto fica por cima de tudo; o toast precisa estar dentro dele para aparecer
    const host = document.querySelector("dialog[open]") || document.body;
    if (el.parentElement !== host) host.appendChild(el);
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  const tamanhos = [...C.tamanhos].sort((a, b) => a.ordem - b.ordem);
  const bordas = C.adicionais.filter((a) => a.tipo === "crust");
  const extras = C.adicionais.filter((a) => a.tipo === "extra");
  const maxSaboresGeral = Math.max(...tamanhos.map((t) => t.maxSabores));
  const numeroWhats = (new URLSearchParams(location.search).get("whats") || P.whatsapp || "").replace(/\D/g, "");

  // ---------- regras de preço (iguais a src/services/pricing.py do sistema) ----------
  function precoPizza(precosSabores) {
    if (P.regraMeioAMeio === "average") {
      const n = precosSabores.length;
      return Math.floor((2 * precosSabores.reduce((a, b) => a + b, 0) + n) / (2 * n));
    }
    return Math.max(...precosSabores);
  }

  function precoUnitario(item) {
    if (item.kind === "product") return byId(C.produtos, item.productId).precoCents;
    const sabores = item.flavorIds.map((id) => byId(C.sabores, id).precos[item.sizeId]);
    const adicionais = [item.crustId, ...item.extraIds]
      .filter(Boolean)
      .reduce((soma, id) => soma + byId(C.adicionais, id).precoCents, 0);
    return precoPizza(sabores) + adicionais;
  }

  // ---------- horário ----------
  function statusHorario(agora = new Date()) {
    const hoje = P.horarios[agora.getDay()];
    const hhmm = agora.toTimeString().slice(0, 5);
    if (hoje && hhmm >= hoje[0] && hhmm < hoje[1]) return { aberto: true, texto: `Aberto · até ${hoje[1]}` };
    if (hoje && hhmm < hoje[0]) return { aberto: false, texto: `Fechado · abre hoje às ${hoje[0]}` };
    return { aberto: false, texto: "Fechado agora" };
  }

  // ---------- sacola ----------
  let sacola = store.get("sacola", []).filter((it) => {
    try {
      return precoUnitario(it) >= 0; // descarta itens que não existem mais no cardápio
    } catch {
      return false;
    }
  });
  const salvarSacola = () => store.set("sacola", sacola);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const subtotal = () => sacola.reduce((s, it) => s + precoUnitario(it) * it.quantity, 0);
  const totalItens = () => sacola.reduce((s, it) => s + it.quantity, 0);

  function descreverItem(item) {
    if (item.kind === "product") {
      const p = byId(C.produtos, item.productId);
      return { titulo: p.nome, linhas: [], obs: item.notes };
    }
    const t = byId(tamanhos, item.sizeId);
    const n = item.flavorIds.length;
    const linhas = item.flavorIds.map((id) => `${fracao(n)}${byId(C.sabores, id).nome}`);
    if (item.crustId) linhas.push(`Borda: ${byId(C.adicionais, item.crustId).nome}`);
    if (item.extraIds.length) linhas.push(`Adicionais: ${item.extraIds.map((id) => byId(C.adicionais, id).nome).join(", ")}`);
    return { titulo: `Pizza ${t.nome} (${t.fatias} fatias)`, linhas, obs: item.notes };
  }

  function atualizarBarra() {
    const bar = $("#sacola-bar");
    bar.hidden = sacola.length === 0;
    $("#sacola-qtd").textContent = totalItens();
    $("#sacola-total").textContent = brl(subtotal());
  }

  function adicionarProduto(productId) {
    const existente = sacola.find((it) => it.kind === "product" && it.productId === productId && !it.notes);
    if (existente) existente.quantity = Math.min(99, existente.quantity + 1);
    else sacola.push({ uid: uid(), kind: "product", productId, quantity: 1, notes: "" });
    salvarSacola();
    atualizarBarra();
    toast(`${byId(C.produtos, productId).nome} adicionado à sacola`);
  }

  // ---------- página ----------
  function renderPagina() {
    $("#nome-pizzaria").textContent = P.nome;
    $("#slogan").textContent = P.slogan;
    document.title = `Cardápio · ${P.nome}`;
    $("#demo-banner").hidden = !P.modoDemo;

    const st = statusHorario();
    const chip = $("#status-aberto");
    chip.textContent = st.texto;
    chip.classList.toggle("chip-aberto", st.aberto);
    chip.classList.toggle("chip-fechado", !st.aberto);
    $("#info-entrega").textContent = `🛵 ${P.tempoEntrega}`;
    $("#info-minimo").textContent = `Pedido mín. ${brl(P.pedidoMinimoCents)}`;
    $("#monte-sub").textContent = `Escolha o tamanho e até ${plural(maxSaboresGeral, "sabor", "sabores")}`;

    // navegação por categoria
    const cats = [{ id: "pizzas", nome: "Pizzas" }, ...C.categorias.map((c) => ({ id: `cat-${c.id}`, nome: c.nome }))];
    $("#cat-nav").innerHTML = cats.map((c) => `<a href="#sec-${c.id}">${esc(c.nome)}</a>`).join("");

    // sabores
    $("#lista-sabores").innerHTML = C.sabores
      .map((s) => {
        const menor = Math.min(...Object.values(s.precos));
        return `
        <li>
          <button class="item" type="button" data-action="abrir-montador" data-sabor="${s.id}">
            <span class="item-emoji" aria-hidden="true">${s.emoji || "🍕"}</span>
            <span class="item-txt">
              <strong>${esc(s.nome)}</strong>
              <small>${esc(s.descricao || "")}</small>
              <span class="item-preco">a partir de ${brl(menor)}${s.aceitaMeio ? "" : ' <em class="tag">só inteira</em>'}</span>
            </span>
            <span class="item-add" aria-hidden="true">+</span>
          </button>
        </li>`;
      })
      .join("");

    // produtos por categoria
    $("#secoes-produtos").innerHTML = C.categorias
      .map((cat) => {
        const itens = C.produtos.filter((p) => p.categoriaId === cat.id && p.ativo !== false);
        if (!itens.length) return "";
        return `
        <section id="sec-cat-${cat.id}" class="secao">
          <h2>${esc(cat.nome)}</h2>
          <ul class="lista">
            ${itens
              .map(
                (p) => `
              <li>
                <button class="item" type="button" data-action="add-produto" data-produto="${p.id}" aria-label="Adicionar ${esc(p.nome)}, ${brl(p.precoCents)}">
                  <span class="item-emoji" aria-hidden="true">${p.emoji || "🛒"}</span>
                  <span class="item-txt">
                    <strong>${esc(p.nome)}</strong>
                    ${p.descricao ? `<small>${esc(p.descricao)}</small>` : ""}
                    <span class="item-preco">${brl(p.precoCents)}</span>
                  </span>
                  <span class="item-add" aria-hidden="true">+</span>
                </button>
              </li>`
              )
              .join("")}
          </ul>
        </section>`;
      })
      .join("");

    atualizarBarra();
  }

  // ---------- montador de pizza ----------
  const dlgPizza = $("#dlg-pizza");
  let pz = null;

  function abrirMontador(saborId) {
    const tamanhoInicial = byId(tamanhos, P.tamanhoPadraoId) ? P.tamanhoPadraoId : tamanhos[0].id;
    pz = { sizeId: tamanhoInicial, flavorIds: [], crustId: null, extraIds: [], quantity: 1, notes: "" };
    if (saborId) {
      const s = byId(C.sabores, saborId);
      if (!s.precos[pz.sizeId]) pz.sizeId = Number(Object.keys(s.precos)[0]);
      pz.flavorIds = [saborId];
    }
    $("#pz-obs").value = "";
    $("#pz-busca").value = "";
    renderMontador();
    dlgPizza.showModal();
    $(".sheet-body", dlgPizza).scrollTop = 0;
  }

  function escolherTamanho(id) {
    const t = byId(tamanhos, id);
    pz.sizeId = id;
    const semPreco = pz.flavorIds.filter((fid) => !byId(C.sabores, fid).precos[id]);
    if (semPreco.length) {
      pz.flavorIds = pz.flavorIds.filter((fid) => !semPreco.includes(fid));
      toast(`${byId(C.sabores, semPreco[0]).nome} não é vendida no tamanho ${t.nome}`);
    }
    if (pz.flavorIds.length > t.maxSabores) {
      pz.flavorIds = pz.flavorIds.slice(0, t.maxSabores);
      toast(`O tamanho ${t.nome} aceita até ${plural(t.maxSabores, "sabor", "sabores")}`);
    }
    renderMontador();
  }

  function alternarSabor(id) {
    const t = byId(tamanhos, pz.sizeId);
    if (pz.flavorIds.includes(id)) {
      pz.flavorIds = pz.flavorIds.filter((x) => x !== id);
    } else if (t.maxSabores === 1) {
      pz.flavorIds = [id];
    } else if (pz.flavorIds.length >= t.maxSabores) {
      toast(`O tamanho ${t.nome} aceita até ${plural(t.maxSabores, "sabor", "sabores")}`);
      return;
    } else {
      const juntos = [...pz.flavorIds, id].map((x) => byId(C.sabores, x));
      const bloqueia = juntos.length > 1 && juntos.find((x) => !x.aceitaMeio);
      if (bloqueia) {
        toast(`${bloqueia.nome} não pode ser meio a meio`);
        return;
      }
      pz.flavorIds.push(id);
    }
    renderMontador();
  }

  const CORES = ["#e4572e", "#f3a712", "#669bbc", "#8ab17d", "#b5838d"];

  function svgPizza(fatias, sabores) {
    const r = 56, cx = 64, cy = 64;
    const n = Math.max(1, sabores.length);
    const ponto = (ang, raio) => [cx + raio * Math.cos(ang), cy + raio * Math.sin(ang)];
    let setores = "";
    if (sabores.length <= 1) {
      setores = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${sabores.length ? CORES[0] : "var(--vazio)"}"/>`;
    } else {
      for (let i = 0; i < n; i++) {
        const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        const a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / n;
        const [x0, y0] = ponto(a0, r);
        const [x1, y1] = ponto(a1, r);
        setores += `<path d="M${cx},${cy} L${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)},${y1.toFixed(2)} Z" fill="${CORES[i % CORES.length]}"/>`;
      }
    }
    let cortes = "";
    for (let i = 0; i < fatias; i++) {
      const [x, y] = ponto(-Math.PI / 2 + (i * 2 * Math.PI) / fatias, r);
      cortes += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}"/>`;
    }
    return `<svg viewBox="0 0 128 128" width="112" height="112" role="img" aria-label="Pizza com ${fatias} fatias">
      <circle cx="${cx}" cy="${cy}" r="${r + 5}" fill="var(--borda-pizza)"/>
      ${setores}
      <g stroke="rgba(255,255,255,.75)" stroke-width="1.2">${cortes}</g>
    </svg>`;
  }

  function renderMontador() {
    const t = byId(tamanhos, pz.sizeId);
    const selecionados = pz.flavorIds.map((id) => byId(C.sabores, id));
    const busca = $("#pz-busca").value.trim().toLocaleLowerCase("pt-BR");

    // prévia
    $("#pz-svg").innerHTML = svgPizza(t.fatias, selecionados);
    const n = selecionados.length;
    $("#pz-resumo").innerHTML = n
      ? `<strong>Pizza ${esc(t.nome)}</strong>
         <ul>${selecionados
           .map((s, i) => `<li><i style="background:${n > 1 ? CORES[i % CORES.length] : CORES[0]}"></i>${fracao(n)}${esc(s.nome)}</li>`)
           .join("")}</ul>
         ${n > 1 ? `<small>${n === 2 ? "Meio a meio" : `${n} sabores`}: ${P.regraMeioAMeio === "average" ? "cobra a média dos sabores" : "cobra o sabor mais caro"}</small>` : ""}`
      : `<strong>Pizza ${esc(t.nome)}</strong><small>Escolha ${t.maxSabores > 1 ? `até ${t.maxSabores} sabores` : "o sabor"} abaixo</small>`;

    // tamanhos
    $("#pz-tamanhos").innerHTML = tamanhos
      .map(
        (tm) => `
      <button type="button" class="opcao ${tm.id === pz.sizeId ? "sel" : ""}" data-action="tamanho" data-id="${tm.id}" aria-pressed="${tm.id === pz.sizeId}">
        <strong>${esc(tm.nome)}</strong>
        <small>${tm.fatias} fatias · até ${plural(tm.maxSabores, "sabor", "sabores")}</small>
      </button>`
      )
      .join("");

    $("#pz-limite").textContent = `${n}/${t.maxSabores} escolhido${t.maxSabores > 1 ? "s" : ""}`;

    // sabores
    $("#pz-sabores").innerHTML = C.sabores
      .filter((s) => !busca || s.nome.toLocaleLowerCase("pt-BR").includes(busca))
      .map((s) => {
        const preco = s.precos[pz.sizeId];
        const sel = pz.flavorIds.includes(s.id);
        const cheio = !sel && n >= t.maxSabores && t.maxSabores > 1;
        const meioBloq = !sel && n >= 1 && t.maxSabores > 1 && (!s.aceitaMeio || selecionados.some((x) => !x.aceitaMeio));
        const indisponivel = preco == null;
        const nota = indisponivel
          ? `Não disponível no ${esc(t.nome)}`
          : meioBloq
          ? "Não combina em meio a meio"
          : brl(preco);
        return `
        <li>
          <button type="button" class="sabor ${sel ? "sel" : ""} ${cheio || meioBloq || indisponivel ? "apagado" : ""}"
            data-action="sabor" data-id="${s.id}" aria-pressed="${sel}" ${indisponivel ? "disabled" : ""}>
            <span class="marca" aria-hidden="true">${sel ? "✓" : ""}</span>
            <span class="item-txt"><strong>${s.emoji || ""} ${esc(s.nome)}</strong><small>${esc(s.descricao || "")}</small></span>
            <span class="sabor-preco">${nota}</span>
          </button>
        </li>`;
      })
      .join("") || `<li class="vazio">Nenhum sabor encontrado</li>`;

    // bordas
    $("#pz-bordas").innerHTML = [{ id: null, nome: "Sem borda recheada", precoCents: 0 }, ...bordas]
      .map(
        (b) => `
      <button type="button" class="linha-opcao ${pz.crustId === b.id ? "sel" : ""}" data-action="borda" data-id="${b.id ?? ""}" role="radio" aria-checked="${pz.crustId === b.id}">
        <span class="radio" aria-hidden="true"></span>${esc(b.nome)}<span class="mais">${b.precoCents ? `+ ${brl(b.precoCents)}` : ""}</span>
      </button>`
      )
      .join("");

    // extras
    $("#pz-extras").innerHTML = extras
      .map((e) => {
        const sel = pz.extraIds.includes(e.id);
        return `
      <button type="button" class="linha-opcao ${sel ? "sel" : ""}" data-action="extra" data-id="${e.id}" role="checkbox" aria-checked="${sel}">
        <span class="checkbox" aria-hidden="true">${sel ? "✓" : ""}</span>${esc(e.nome)}<span class="mais">+ ${brl(e.precoCents)}</span>
      </button>`;
      })
      .join("");

    // rodapé
    $("#pz-qtd").innerHTML = stepper(pz.quantity, "pz-menos", "pz-mais");
    const btn = $("#pz-adicionar");
    if (n === 0) {
      btn.disabled = true;
      btn.textContent = "Escolha um sabor";
    } else {
      btn.disabled = false;
      const unit = precoUnitario({ kind: "pizza", ...pz });
      btn.innerHTML = `Adicionar <span class="sep">·</span> ${brl(unit * pz.quantity)}`;
    }
  }

  function stepper(qtd, acaoMenos, acaoMais, uidItem = "") {
    return `
      <button type="button" class="step" data-action="${acaoMenos}" data-uid="${uidItem}" aria-label="Diminuir">−</button>
      <span class="step-num" aria-live="polite">${qtd}</span>
      <button type="button" class="step" data-action="${acaoMais}" data-uid="${uidItem}" aria-label="Aumentar">+</button>`;
  }

  function adicionarPizza() {
    if (!pz.flavorIds.length) return;
    pz.notes = $("#pz-obs").value.trim();
    sacola.push({ uid: uid(), kind: "pizza", ...pz, flavorIds: [...pz.flavorIds], extraIds: [...pz.extraIds] });
    salvarSacola();
    atualizarBarra();
    dlgPizza.close();
    toast("Pizza adicionada à sacola 🍕");
  }

  // ---------- sacola (dialog) ----------
  const dlgSacola = $("#dlg-sacola");

  function renderSacola() {
    if (!sacola.length) {
      $("#sacola-body").innerHTML = `<div class="vazio-grande"><span>🛍️</span><p>Sua sacola está vazia.</p></div>`;
      $("#sacola-foot").innerHTML = `<button class="btn btn-ghost" type="button" data-action="fechar">Ver cardápio</button>`;
      atualizarBarra();
      return;
    }
    $("#sacola-body").innerHTML = `
      <ul class="sacola-lista">
        ${sacola
          .map((it) => {
            const d = descreverItem(it);
            return `
          <li>
            <div class="sacola-item-txt">
              <strong>${esc(d.titulo)}</strong>
              ${d.linhas.map((l) => `<small>${esc(l)}</small>`).join("")}
              ${d.obs ? `<small class="obs">Obs.: ${esc(d.obs)}</small>` : ""}
              <span class="item-preco">${brl(precoUnitario(it) * it.quantity)}</span>
            </div>
            <div class="stepper stepper-sm">${stepper(it.quantity, "item-menos", "item-mais", it.uid)}</div>
          </li>`;
          })
          .join("")}
      </ul>
      <button class="link" type="button" data-action="limpar">Esvaziar sacola</button>`;
    const sub = subtotal();
    const falta = P.pedidoMinimoCents - sub;
    $("#sacola-foot").innerHTML = `
      <div class="totais-linha"><span>Subtotal</span><strong>${brl(sub)}</strong></div>
      ${falta > 0 ? `<p class="aviso">Pedido mínimo de ${brl(P.pedidoMinimoCents)} — faltam ${brl(falta)}</p>` : ""}
      <div class="foot-botoes">
        <button class="btn btn-ghost" type="button" data-action="fechar">Continuar comprando</button>
        <button class="btn btn-primary" type="button" data-action="ir-checkout" ${falta > 0 ? "disabled" : ""}>Finalizar</button>
      </div>`;
    atualizarBarra();
  }

  function mudarQtdItem(uidItem, delta) {
    const it = sacola.find((x) => x.uid === uidItem);
    if (!it) return;
    it.quantity += delta;
    if (it.quantity <= 0) sacola = sacola.filter((x) => x !== it);
    it.quantity = Math.min(99, it.quantity);
    salvarSacola();
    renderSacola();
  }

  // ---------- finalizar ----------
  const dlgCheckout = $("#dlg-checkout");
  const form = $("#form-checkout");

  function mascaraTelefone(v) {
    const d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : "";
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }

  function lerCentavos(txt) {
    const limpo = String(txt || "").replace(/[^\d,.]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
    const n = parseFloat(limpo);
    return Number.isFinite(n) ? Math.round(n * 100) : null;
  }

  function dadosForm() {
    const f = new FormData(form);
    const tipo = f.get("tipo");
    const bairroIdx = f.get("bairro");
    const bairro = bairroIdx ? P.bairros[Number(bairroIdx)] || null : null;
    const taxa = tipo === "delivery" && bairro ? bairro.taxaCents : 0;
    const sub = subtotal();
    return {
      tipo,
      nome: String(f.get("nome") || "").trim(),
      telefone: String(f.get("telefone") || "").trim(),
      bairro,
      bairroIdx,
      rua: String(f.get("rua") || "").trim(),
      numero: String(f.get("numero") || "").trim(),
      complemento: String(f.get("complemento") || "").trim(),
      referencia: String(f.get("referencia") || "").trim(),
      pagamento: f.get("pagamento"),
      trocoPara: f.get("pagamento") === "cash" ? lerCentavos(f.get("troco")) : null,
      obs: String(f.get("obs") || "").trim(),
      lembrar: f.get("lembrar") === "on",
      subtotal: sub,
      taxa,
      total: sub + taxa,
    };
  }

  function atualizarCheckout() {
    const d = dadosForm();
    $("#bloco-endereco").hidden = d.tipo !== "delivery";
    $("#bloco-endereco").disabled = d.tipo !== "delivery";
    $("#bloco-troco").hidden = d.pagamento !== "cash";
    $("#ck-totais").innerHTML = `
      <div class="totais-linha"><span>Subtotal</span><span>${brl(d.subtotal)}</span></div>
      ${d.tipo === "delivery" ? `<div class="totais-linha"><span>Taxa de entrega${d.bairro ? ` (${esc(d.bairro.nome)})` : ""}</span><span>${d.bairro ? brl(d.taxa) : "escolha o bairro"}</span></div>` : ""}
      <div class="totais-linha total"><span>Total</span><strong>${brl(d.total)}</strong></div>
      <p class="tempo">${d.tipo === "delivery" ? `🛵 Entrega em ${P.tempoEntrega}` : `🏪 Pronto para retirar em ${P.tempoRetirada}`}</p>`;
  }

  function abrirCheckout() {
    const sel = form.elements.bairro;
    sel.innerHTML =
      `<option value="">Selecione…</option>` +
      P.bairros.map((b, i) => `<option value="${i}">${esc(b.nome)} — ${brl(b.taxaCents)}</option>`).join("");
    const salvo = store.get("cliente", null);
    if (salvo) {
      for (const [k, v] of Object.entries(salvo)) {
        const el = form.elements[k];
        if (!el || v == null) continue;
        el.value = v; // funciona para inputs e grupos de radio
      }
    }
    limparErros();
    atualizarCheckout();
    dlgSacola.close();
    dlgCheckout.showModal();
    $(".sheet-body", dlgCheckout).scrollTop = 0;
  }

  function limparErros() {
    form.querySelectorAll(".erro").forEach((e) => e.remove());
    form.querySelectorAll("[aria-invalid]").forEach((e) => e.removeAttribute("aria-invalid"));
  }

  function erro(nome, msg) {
    const el = form.elements[nome];
    el.setAttribute("aria-invalid", "true");
    const p = document.createElement("span");
    p.className = "erro";
    p.textContent = msg;
    el.closest("label").appendChild(p);
    return el;
  }

  function validar(d) {
    limparErros();
    const erros = [];
    if (d.nome.length < 2) erros.push(erro("nome", "Informe seu nome"));
    if (d.telefone.replace(/\D/g, "").length < 10) erros.push(erro("telefone", "Telefone com DDD"));
    if (d.tipo === "delivery") {
      if (!d.bairro) erros.push(erro("bairro", "Escolha o bairro"));
      if (!d.rua) erros.push(erro("rua", "Informe a rua"));
      if (!d.numero) erros.push(erro("numero", "Nº"));
    }
    if (d.pagamento === "cash" && d.trocoPara != null && d.trocoPara < d.total)
      erros.push(erro("troco", `O troco precisa ser para mais de ${brl(d.total)}`));
    if (erros.length) erros[0].focus();
    return erros.length === 0;
  }

  const NOMES_PAGAMENTO = { pix: "Pix", cash: "Dinheiro", credit_card: "Cartão de crédito", debit_card: "Cartão de débito" };

  function montarMensagem(d) {
    const L = [];
    L.push(`🍕 *Novo pedido — ${P.nome}*`, "");
    for (const it of sacola) {
      const desc = descreverItem(it);
      L.push(`*${it.quantity}x ${desc.titulo}* — ${brl(precoUnitario(it) * it.quantity)}`);
      for (const l of desc.linhas) L.push(`   • ${l}`);
      if (desc.obs) L.push(`   • _Obs.: ${desc.obs}_`);
    }
    L.push("", `Subtotal: ${brl(d.subtotal)}`);
    if (d.tipo === "delivery") L.push(`Taxa de entrega: ${brl(d.taxa)}`);
    L.push(`*Total: ${brl(d.total)}*`, "");
    if (d.tipo === "delivery") {
      L.push("🛵 *Entrega*");
      L.push(`${d.rua}, ${d.numero}${d.complemento ? ` — ${d.complemento}` : ""}`);
      L.push(`Bairro: ${d.bairro.nome}`);
      if (d.referencia) L.push(`Referência: ${d.referencia}`);
    } else {
      L.push("🏪 *Retirada no local*");
    }
    L.push("", `👤 ${d.nome} · ${d.telefone}`);
    let pag = `💳 Pagamento: ${NOMES_PAGAMENTO[d.pagamento]}`;
    if (d.pagamento === "cash") pag += d.trocoPara ? ` — troco para ${brl(d.trocoPara)} (devolver ${brl(d.trocoPara - d.total)})` : " — sem troco";
    L.push(pag);
    if (d.obs) L.push(`📝 ${d.obs}`);
    L.push("", "_Pedido feito pelo cardápio online_");
    return L.join("\n");
  }

  // Formato que o sistema do PC já aceita (OrderIn em src/schemas/order.py). Usado na fase 2.
  function montarPayloadSistema(d) {
    const endereco =
      d.tipo === "delivery"
        ? `${d.rua}, ${d.numero}${d.complemento ? ` - ${d.complemento}` : ""} - ${d.bairro.nome}${d.referencia ? ` (ref.: ${d.referencia})` : ""}`
        : null;
    const notas = [d.obs, d.pagamento === "cash" && d.trocoPara ? `Troco para ${brl(d.trocoPara)}` : ""].filter(Boolean).join(" | ");
    return {
      order_type: d.tipo,
      customer_name: d.nome,
      customer_phone: d.telefone,
      delivery_address: endereco,
      delivery_fee_cents: d.taxa,
      discount_cents: 0,
      payment_method: d.pagamento,
      notes: notas || null,
      items: sacola.map((it) =>
        it.kind === "pizza"
          ? {
              kind: "pizza",
              quantity: it.quantity,
              size_id: it.sizeId,
              flavor_ids: it.flavorIds,
              additional_ids: [it.crustId, ...it.extraIds].filter(Boolean),
              notes: it.notes || null,
            }
          : { kind: "product", quantity: it.quantity, product_id: it.productId, notes: it.notes || null }
      ),
    };
  }

  // ---------- revisão e envio ----------
  const dlgEnvio = $("#dlg-envio");
  let ultimoEnvio = null;

  function bolhaHtml(texto) {
    // converte *negrito* e _itálico_ do WhatsApp para a prévia
    return esc(texto)
      .replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>")
      .replace(/(^|\s)_([^_\n]+)_/g, "$1<em>$2</em>")
      .replace(/\n/g, "<br>");
  }

  function linkWhats(texto) {
    const base = numeroWhats ? `https://wa.me/${numeroWhats}` : "https://wa.me/";
    return `${base}?text=${encodeURIComponent(texto)}`;
  }

  function abrirRevisao(d) {
    const msg = montarMensagem(d);
    ultimoEnvio = { msg, payload: montarPayloadSistema(d) };
    $("#envio-titulo").textContent = "Confira seu pedido";
    $("#envio-voltar").hidden = false;
    $("#envio-body").innerHTML = `
      <p class="explica">Esta é a mensagem que vai chegar no WhatsApp da pizzaria${numeroWhats ? "" : " (no protótipo, o WhatsApp vai perguntar para quem enviar)"}:</p>
      <div class="whats-tela">
        <div class="whats-topo"><span class="whats-avatar">🍕</span><span>${esc(P.nome)}</span></div>
        <div class="bolha">${bolhaHtml(msg)}<span class="hora">${new Date().toTimeString().slice(0, 5)} ✓✓</span></div>
      </div>`;
    $("#envio-foot").innerHTML = `
      <a class="btn btn-whats" id="btn-enviar" href="${linkWhats(msg)}" target="_blank" rel="noopener">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>
        Enviar pelo WhatsApp
      </a>`;
    dlgCheckout.close();
    dlgEnvio.showModal();
    $(".sheet-body", dlgEnvio).scrollTop = 0;
  }

  function mostrarEnviado() {
    $("#envio-titulo").textContent = "Pedido pronto! 🎉";
    $("#envio-voltar").hidden = true;
    $("#envio-body").innerHTML = `
      <div class="vazio-grande">
        <span>✅</span>
        <p><strong>Agora é só tocar em enviar no WhatsApp.</strong><br>A pizzaria confirma seu pedido por lá.</p>
        <p class="explica">O WhatsApp não abriu? <a href="${linkWhats(ultimoEnvio.msg)}" target="_blank" rel="noopener">Tente de novo</a>.</p>
      </div>
      <details class="dev">
        <summary>Fase 2: como esse pedido chegaria no sistema do balcão</summary>
        <p>Em vez de (ou além de) ir para o WhatsApp, o mesmo pedido seria enviado neste formato — que é exatamente o que o
        <code>OrderService.create_order()</code> do sistema desktop já recebe. Ele cairia na tela de pedidos e sairia impresso na cozinha.</p>
        <pre>${esc(JSON.stringify(ultimoEnvio.payload, null, 2))}</pre>
      </details>`;
    $("#envio-foot").innerHTML = `<button class="btn btn-primary" type="button" data-action="novo-pedido">Fazer outro pedido</button>`;
  }

  // ---------- eventos ----------
  document.addEventListener("click", (ev) => {
    const alvo = ev.target.closest("[data-action]");
    if (!alvo) return;
    const acao = alvo.dataset.action;
    const id = alvo.dataset.id === "" ? null : Number(alvo.dataset.id);
    switch (acao) {
      case "abrir-montador":
        abrirMontador(alvo.dataset.sabor ? Number(alvo.dataset.sabor) : null);
        break;
      case "add-produto":
        adicionarProduto(Number(alvo.dataset.produto));
        break;
      case "tamanho":
        escolherTamanho(id);
        break;
      case "sabor":
        alternarSabor(id);
        break;
      case "borda":
        pz.crustId = id;
        renderMontador();
        break;
      case "extra":
        pz.extraIds = pz.extraIds.includes(id) ? pz.extraIds.filter((x) => x !== id) : [...pz.extraIds, id];
        renderMontador();
        break;
      case "pz-menos":
        pz.quantity = Math.max(1, pz.quantity - 1);
        renderMontador();
        break;
      case "pz-mais":
        pz.quantity = Math.min(99, pz.quantity + 1);
        renderMontador();
        break;
      case "adicionar-pizza":
        adicionarPizza();
        break;
      case "abrir-sacola":
        renderSacola();
        dlgSacola.showModal();
        break;
      case "item-menos":
        mudarQtdItem(alvo.dataset.uid, -1);
        break;
      case "item-mais":
        mudarQtdItem(alvo.dataset.uid, +1);
        break;
      case "limpar":
        sacola = [];
        salvarSacola();
        renderSacola();
        break;
      case "ir-checkout":
        abrirCheckout();
        break;
      case "voltar-sacola":
        dlgCheckout.close();
        renderSacola();
        dlgSacola.showModal();
        break;
      case "voltar-checkout":
        dlgEnvio.close();
        dlgCheckout.showModal();
        break;
      case "novo-pedido":
        sacola = [];
        salvarSacola();
        atualizarBarra();
        dlgEnvio.close();
        window.scrollTo({ top: 0, behavior: "smooth" });
        break;
      case "fechar":
        alvo.closest("dialog").close();
        break;
    }
  });

  // Envio: o link abre o WhatsApp; aqui só trocamos a tela para "pedido pronto"
  dlgEnvio.addEventListener("click", (ev) => {
    if (ev.target.closest("#btn-enviar")) setTimeout(mostrarEnviado, 300);
  });

  // fechar o dialog ao tocar fora dele
  document.querySelectorAll("dialog").forEach((dlg) =>
    dlg.addEventListener("click", (ev) => {
      if (ev.target === dlg) dlg.close();
    })
  );

  $("#pz-busca").addEventListener("input", renderMontador);

  form.addEventListener("input", (ev) => {
    if (ev.target.name === "telefone") ev.target.value = mascaraTelefone(ev.target.value);
    if (ev.target.getAttribute("aria-invalid")) {
      ev.target.removeAttribute("aria-invalid");
      ev.target.closest("label")?.querySelector(".erro")?.remove();
    }
    atualizarCheckout();
  });
  form.addEventListener("change", atualizarCheckout);

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const d = dadosForm();
    if (!validar(d)) return;
    if (d.lembrar) {
      store.set("cliente", {
        tipo: d.tipo, nome: d.nome, telefone: d.telefone, bairro: d.bairroIdx, rua: d.rua,
        numero: d.numero, complemento: d.complemento, referencia: d.referencia, pagamento: d.pagamento,
      });
    } else {
      store.set("cliente", null);
    }
    abrirRevisao(d);
  });

  renderPagina();
})();
