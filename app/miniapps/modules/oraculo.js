/* =========================================================
   5) ORÁCULO ARGENTINO (Bola 8 Mágica)
   ========================================================= */

const ANSWERS = [
  "Mandale sin miedo al éxito.",
  "Sí, de una, ni lo pienses.",
  "Más claro echale agua: SÍ.",
  "Olvidate, sale re bien.",
  "Obvio pa, ¿qué estás esperando?",
  "Las estrellas dicen que sí (y el mate también).",
  "Mmm... dudoso, preguntame después de unos mates.",
  "Mitad y mitad, tirá una moneda.",
  "Ni idea che, fijate vos.",
  "Hoy no es el día, probá mañana.",
  "Mirá... yo te diría que mejor no.",
  "No ni loco, te vas a arrepentir.",
  "Salí de ahí maravilla.",
  "Cero chances, buscá plan B.",
  "El universo está en AFK, volvé a intentar.",
  "Sí, pero sin contarle a nadie.",
  "Totalmente, hacelo por la anécdota."
];

export function initOraculo({ escapeHtml }) {
  const form = document.getElementById("oracle-form");
  const input = document.getElementById("oracle-question");
  const ball = document.getElementById("eight-ball");
  const answerEl = document.getElementById("oracle-answer");
  const historyEl = document.getElementById("oracle-history");

  const history = [];

  function renderHistory() {
    historyEl.innerHTML = history
      .slice(0, 5)
      .map(
        (h) => `
      <div class="oracle-hist-item">
        <span><strong>${escapeHtml(h.q)}</strong></span>
        <span style="color:var(--accent);font-weight:700;">${escapeHtml(h.a)}</span>
      </div>`
      )
      .join("");
  }

  function ask() {
    const q = input.value.trim() || "Consulta misteriosa";
    ball.classList.remove("is-shaking");
    void ball.offsetWidth;
    ball.classList.add("is-shaking");
    answerEl.textContent = "...";

    setTimeout(() => {
      const a = ANSWERS[Math.floor(Math.random() * ANSWERS.length)];
      answerEl.textContent = a;
      history.unshift({ q, a });
      if (history.length > 5) history.pop();
      renderHistory();
    }, 360);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    ask();
  });
  ball.addEventListener("click", ask);

  return { render: renderHistory };
}
