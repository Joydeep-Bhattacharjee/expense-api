import { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function App() {
  const [people, setPeople] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [name, setName] = useState('');
  const [payerId, setPayerId] = useState('');
  const [amount, setAmount] = useState('');
  const [participants, setParticipants] = useState([]);
  const [settlements, setSettlements] = useState([]);

  useEffect(()=>{ fetchPeople(); fetchExpenses(); }, []);

  async function fetchPeople(){
    const r = await fetch(`${API}/people`);
    setPeople(await r.json());
  }
  async function fetchExpenses(){
    const r = await fetch(`${API}/expenses`);
    setExpenses(await r.json());
  }

  async function addPerson(e){
    e.preventDefault();
    const raw = (name || '').trim();
    if(!raw) return;

    // Allow comma-separated names (e.g. "Alice, Bob, Charlie")
    const many = raw.split(',').map(s => s.trim()).filter(Boolean);
    if (many.length > 1) {
      await fetch(`${API}/people`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ names: many })});
    } else {
      await fetch(`${API}/people`, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ name: raw })});
    }

    setName(''); fetchPeople();
  }

  async function toggleParticipant(id){
    setParticipants(prev => prev.includes(id) ? prev.filter(x=>x!==id) : [...prev, id]);
  }

  async function addExpense(e){
    e.preventDefault();
    if(!payerId || !amount || participants.length===0) return alert('fill fields');
    await fetch(`${API}/expenses`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ payerId, amount: Number(amount), participants })
    });
    setAmount(''); setParticipants([]); fetchExpenses();
  }

  async function computeSett(){
    const r = await fetch(`${API}/settlements`);
    const j = await r.json();
    setSettlements(j.settlements || []);
  }

  async function clearAll(){
    await fetch(`${API}/clear`, {method:'POST'});
    fetchPeople(); fetchExpenses(); setSettlements([]);
  }

  return (
    <div style={{padding:20, fontFamily:'sans-serif', maxWidth:800, margin:'auto'}}>
      <h1>Expense Splitter</h1>

      <section style={{border:'1px solid #ddd', padding:10, marginBottom:10}}>
        <h3>Add person</h3>
        <form onSubmit={addPerson}>
          <input value={name} onChange={e=>setName(e.target.value)} placeholder="Name or comma-separated names (e.g. Alice, Bob)" />
          <button type="submit">Add</button>
        </form>
        <div>
          <strong>People:</strong> {people.map(p=>p.name).join(', ') || '—'}
        </div>
      </section>

      <section style={{border:'1px solid #ddd', padding:10, marginBottom:10}}>
        <h3>Add expense</h3>
        <form onSubmit={addExpense}>
          <div>
            <label>Who paid? </label>
            <select value={payerId} onChange={e=>setPayerId(e.target.value)}>
              <option value="">Choose</option>
              {people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label>Amount: </label>
            <input value={amount} onChange={e=>setAmount(e.target.value)} placeholder="e.g. 45.50" />
          </div>
          <div>
            <label>Participants:</label>
            <div>
              {people.map(p => (
                <label key={p.id} style={{marginRight:8}}>
                  <input type="checkbox" checked={participants.includes(p.id)} onChange={()=>toggleParticipant(p.id)} /> {p.name}
                </label>
              ))}
            </div>
          </div>
          <button type="submit">Add Expense</button>
        </form>

        <div>
          <h4>Expenses</h4>
          <ul>
            {expenses.map(e => <li key={e.id}>{e.amount} paid by {people.find(p=>p.id===e.payerId)?.name || e.payerId} — split among {e.participants.map(id=>people.find(p=>p.id===id)?.name || id).join(', ')}</li>)}
          </ul>
        </div>
      </section>

      <section style={{border:'1px solid #ddd', padding:10, marginBottom:10}}>
        <button onClick={computeSett}>Compute who pays whom</button>
        <button onClick={clearAll} style={{marginLeft:10}}>Clear all</button>

        <h3>Settlements</h3>
        <ul>
          {settlements.length === 0 && <li>No settlements yet — click compute.</li>}
          {settlements.map((s,i) => (
            <li key={i}>{s.fromName} pays {s.toName} — ${s.amount.toFixed(2)}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default App;
