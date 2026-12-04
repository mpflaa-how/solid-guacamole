import { requireMember } from '../../api.js';

if (await requireMember()) {
  const field = id => document.getElementById(id);
  const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const number = id => field(id).valueAsNumber;
  for (const button of document.querySelectorAll('.tab-btn')) {
    button.addEventListener('click', () => {
      for (const control of document.querySelectorAll('.tab-btn')) {
        control.setAttribute('aria-pressed', String(control === button));
      }
      for (const tab of document.querySelectorAll('.tab')) {
        tab.hidden = tab.id !== 'tab-' + button.dataset.tab;
      }
    });
  }

  let total = 0;
  field('bAdd').addEventListener('click', () => {
    const name = field('bName').value.trim();
    const amount = number('bAmount');
    if (!name || !Number.isFinite(amount) || amount <= 0) {
      field('budgetStatus').textContent = 'Enter a category and a positive amount.';
      return;
    }
    total += Math.round(amount * 100);
    const item = document.createElement('li');
    item.textContent = name + ' · ' + currency.format(amount);
    field('bList').append(item);
    field('budgetStatus').textContent = 'Total ' + currency.format(total / 100);
    field('bName').value = '';
    field('bAmount').value = '';
  });

  const operations = {
    '+': (a, b) => a + b,
    '-': (a, b) => a - b,
    '*': (a, b) => a * b,
    '/': (a, b) => a / b,
  };
  function calculate(expression) {
    const tokens = expression.match(/\d+(?:\.\d*)?|\.\d+|[+*/-]/g) || [];
    if (tokens.join('') !== expression || !/^\d|^\.\d/.test(expression) || tokens.length % 2 === 0) return NaN;
    let term = Number(tokens[0]);
    let total = 0;
    let sign = 1;
    for (let index = 1; index < tokens.length; index += 2) {
      const operator = tokens[index];
      const operand = Number(tokens[index + 1]);
      if (!operations[operator] || !Number.isFinite(operand)) return NaN;
      if (operator === '*' || operator === '/') term = operations[operator](term, operand);
      else {
        total += sign * term;
        sign = operator === '+' ? 1 : -1;
        term = operand;
      }
    }
    return total + sign * term;
  }

  let expression = '';
  for (const button of document.querySelectorAll('#calcButtons button')) {
    button.addEventListener('click', () => {
      const token = button.textContent;
      if (token === 'Clear') expression = '';
      else if (token === '=') {
        const result = calculate(expression);
        field('calcDisplay').value = Number.isFinite(result) ? result.toPrecision(12).replace(/(\.\d*?[1-9])0+$|\.0+$/, '$1') : 'Invalid expression';
        expression = '';
        return;
      } else if (expression.length < 80) expression += token;
      field('calcDisplay').value = expression;
    });
  }

  function report(id, result, label) {
    field(id).textContent = Number.isFinite(result)
      ? label + ' ' + currency.format(result)
      : 'Enter valid amounts, rates, and years.';
  }

  field('ciCalc').addEventListener('click', () => {
    const principal = number('ciPrincipal');
    const rate = number('ciRate') / 100;
    const years = number('ciYears');
    const result = principal >= 0 && rate >= -1 && years >= 0 ? principal * (1 + rate) ** years : NaN;
    report('ciOut', result, 'Future value');
  });
  field('loanCalc').addEventListener('click', () => {
    const principal = number('loanAmt');
    const rate = number('loanRate') / 1200;
    const months = Math.round(number('loanYears') * 12);
    let result = NaN;
    if (principal >= 0 && rate >= 0 && months > 0) {
      result = rate === 0 ? principal / months : principal * rate / -Math.expm1(-months * Math.log1p(rate));
    }
    report('loanOut', result, 'Monthly payment');
  });
  document.querySelector('main').hidden = false;
}
