// index.js
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// in-memory storage (reset on server restart)
let people = [];      // [{ id: 'p1', name: 'Alice' }]
let expenses = [];    // [{ id:'e1', payerId:'p1', amount: 30, participants: ['p1','p2'] }]

function uid(prefix='id'){ return prefix + '_' + Math.random().toString(36).slice(2,9); }

// Add person (accepts single `name` or array `names` to add multiple at once)
app.post('/people', (req, res) => {
  const { name, names } = req.body || {};

  // If client sends an array of names, add them all
  if (Array.isArray(names) && names.length > 0) {
    const added = names.filter(n => typeof n === 'string' && n.trim() !== '').map(n => {
      const p = { id: uid('p'), name: n.trim() };
      people.push(p);
      return p;
    });
    if (added.length === 0) return res.status(400).json({ error: 'no valid names provided' });
    return res.json({ added });
  }

  // Otherwise accept a single name string
  if (!name || typeof name !== 'string' || name.trim() === '') {
    return res.status(400).json({ error: 'name required' });
  }
  const p = { id: uid('p'), name: name.trim() };
  people.push(p);
  res.json(p);
});

// List people
app.get('/people', (req, res) => res.json(people));

// Add expense
app.post('/expenses', (req, res) => {
  const { payerId, amount, participants } = req.body;
  if (!payerId || !amount || !participants || !Array.isArray(participants) || participants.length===0) {
    return res.status(400).json({ error: 'payerId, amount, participants required' });
  }
  const e = { id: uid('e'), payerId, amount: Number(amount), participants };
  expenses.push(e);
  res.json(e);
});

// List expenses
app.get('/expenses', (req, res) => res.json(expenses));

// Clear data (for easy testing)
app.post('/clear', (req,res) => {
  people = []; expenses = [];
  res.json({ ok:true });
});

// CORE: compute settlements
app.get('/settlements', (req, res) => {
  // Build balances per person (positive => should receive money, negative => owes)
  const balances = {};
  people.forEach(p => balances[p.id] = 0);

  // For each expense: payer pays full amount; each participant owes equal share
  for (const exp of expenses) {
    const share = exp.amount / exp.participants.length;
    // payer gets +amount (he paid)
    balances[exp.payerId] += exp.amount;
    // each participant owes share (subtract)
    for (const pid of exp.participants) {
      balances[pid] -= share;
    }
  }

  // Convert balances to arrays
  const creditors = []; // {id, amount>0}
  const debtors = [];   // {id, amount<0}
  for (const id of Object.keys(balances)) {
    const amt = Number((balances[id]).toFixed(2));
    if (amt > 0.005) creditors.push({ id, amount: amt });
    else if (amt < -0.005) debtors.push({ id, amount: -amt }); // store positive owed amount
  }

  // Greedy match: pay debtors to creditors
  const settlements = []; // { from, to, amount }
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const pay = Math.min(debtor.amount, creditor.amount);
    settlements.push({ from: debtor.id, to: creditor.id, amount: Number(pay.toFixed(2)) });

    debtor.amount -= pay;
    creditor.amount -= pay;
    if (Math.abs(debtor.amount) < 0.01) i++;
    if (Math.abs(creditor.amount) < 0.01) j++;
  }

  // Add human-readable names
  const byId = Object.fromEntries(people.map(p => [p.id, p.name]));
  const readable = settlements.map(s => ({
    fromId: s.from, toId: s.to, amount: s.amount,
    fromName: byId[s.from] || s.from, toName: byId[s.to] || s.to
  }));

  res.json({ balances, settlements: readable });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log('API listening on', PORT));
