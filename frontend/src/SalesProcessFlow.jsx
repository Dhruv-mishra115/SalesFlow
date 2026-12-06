import './SalesProcessFlow.css'

const stages = [
  { key: 'lead', label: 'Lead Generation', page: 'Leads' },
  { key: 'opportunity', label: 'Opportunity', page: 'Opportunities' },
  { key: 'quote', label: 'Quote', page: 'Quotes' },
  { key: 'order', label: 'Order Creation', page: 'Orders' },
  { key: 'confirmation', label: 'Order Confirmation', page: 'Orders' },
]

const idEquals = (left, right) => String(left ?? '') === String(right ?? '')
const isApproved = quote => String(quote?.status || '').toLowerCase() === 'approved'
const confirmedStatuses = new Set(['confirmed', 'processing', 'shipped', 'delivered'])
const validOrderStatuses = new Set(['pending', ...confirmedStatuses, 'cancelled'])
const validQuoteStatuses = new Set(['draft', 'pending', 'approved', 'rejected'])

export default function SalesProcessFlow({ leads, opportunities, quotes, orders, loading, selectedIds, onSelectLead, onSelectRecord, onNavigate }) {
  const lead = leads.find(item => idEquals(item.id, selectedIds.lead))
  const linkedOpportunities = lead ? opportunities.filter(item => idEquals(item.leadId, lead.id)) : []
  const opportunity = linkedOpportunities.find(item => idEquals(item.id, selectedIds.opportunity)) || linkedOpportunities[0]
  const linkedQuotes = opportunity ? quotes.filter(item => idEquals(item.opportunityId, opportunity.id)) : []
  const quote = linkedQuotes.find(item => idEquals(item.id, selectedIds.quote)) || linkedQuotes[0]
  const linkedOrders = quote ? orders.filter(item => idEquals(item.quoteId, quote.id)) : []
  const order = linkedOrders.find(item => idEquals(item.id, selectedIds.order)) || linkedOrders[0]

  const leadStatus = String(lead?.status || '').toLowerCase()
  const validLead = !!lead && ['new', 'contacted', 'qualified', 'converted'].includes(leadStatus)
  const quoteReady = isApproved(quote)
  const validQuote = !!quote && validQuoteStatuses.has(String(quote.status || '').toLowerCase())
  const validOrder = !!order && validOrderStatuses.has(String(order.status || '').toLowerCase())
  const orderConfirmed = confirmedStatuses.has(String(order?.status || '').toLowerCase())
  const complete = [validLead, !!opportunity, validQuote, !!order && validOrder, orderConfirmed]
  const firstIncomplete = complete.findIndex(done => !done)
  const blocked = [
    !lead ? 'Select a Lead to view its saved sales journey.' : !validLead ? `Lead status “${lead.status}” is not a valid journey status.` : '',
    lead && !opportunity ? 'Convert the Qualified Lead or link a new Opportunity to it.' : '',
    opportunity && !quote ? 'Create a Quote for this Opportunity.' : quote && !validQuote ? 'This Quote has an unsupported status.' : '',
    quote && validQuote && !quoteReady ? `Quote is ${quote.status || 'not approved'}; only an Approved Quote can create an Order.` : quoteReady && !order ? 'Create an Order from this Approved Quote.' : '',
    order && !validOrder ? `Order status “${order.status}” is unsupported.` : '',
    order?.status === 'Cancelled' ? 'Cancelled orders do not complete confirmation.' : order && !orderConfirmed ? `Order is ${order.status}; confirm it through the Order workflow before fulfillment.` : '',
  ]

  const labels = [
    lead ? `${lead.name} · ${lead.status}` : 'Choose a Lead',
    opportunity ? `${opportunity.name} · ${opportunity.stage}` : 'No linked Opportunity',
    quote ? `${quote.quoteNumber} · ${quote.status}` : 'No Quote',
    order ? `${order.orderNumber} · ${order.status}` : 'No Order',
    order ? `${order.orderNumber} · ${order.status}` : 'Awaiting Order',
  ]
  const selectors = [
    <select aria-label="Select journey Lead" value={lead?.id ?? ''} onChange={event => onSelectLead(event.target.value)}>
      <option value="">Select a Lead</option>{leads.map(item => <option key={item.id} value={item.id}>{item.name} · {item.company} · {item.status}</option>)}
    </select>,
    <RecordSelect label="Opportunity" list={linkedOpportunities} selected={opportunity?.id} onChange={id => onSelectRecord('opportunity', id)} name={item => item.name} empty="No opportunity linked to this Lead" />,
    <RecordSelect label="Quote" list={linkedQuotes} selected={quote?.id} onChange={id => onSelectRecord('quote', id)} name={item => `${item.quoteNumber} · ${item.status}`} empty="No quote for this Opportunity" />,
    <RecordSelect label="Order" list={linkedOrders} selected={order?.id} onChange={id => onSelectRecord('order', id)} name={item => `${item.orderNumber} · ${item.status}`} empty="No order for this Quote" />,
    <span className="sales-process-status">{order ? `Saved status: ${order.status}` : 'Create an Order after quote approval'}</span>,
  ]

  return <section className="sales-process" aria-label="Lead to order process">
    <div className="sales-process-heading"><div><h2>Sales Process Flow</h2><p>Progress follows saved Lead, Opportunity, Quote, and Order relationships. Selecting a stage only opens its module.</p></div>{loading && <span className="sales-process-loading">Refreshing records…</span>}</div>
    <div className="sales-process-stages" role="list" aria-label="Sales journey stages">
      {stages.map((stage, index) => {
        const state = complete[index] ? 'complete' : index === firstIncomplete ? 'current' : 'upcoming'
        return <article className={`sales-process-stage ${state}`} key={stage.key} role="listitem">
          <button className="sales-process-stage-link" type="button" onClick={() => onNavigate(stage.page)} aria-label={`Open ${stage.page}: ${stage.label}`}>
            <span className="sales-process-marker" aria-hidden="true">{state === 'complete' ? '✓' : index + 1}</span><span>{stage.label}</span>
          </button>
          <span className="sales-process-record-label">{labels[index]}</span>
          {selectors[index]}
          {blocked[index] && <span className="sales-process-blocker">{blocked[index]}</span>}
        </article>
      })}
    </div>
    {!lead && <p className="sales-process-overview">Choose a Lead above. Older Opportunities without a recorded Lead origin remain unlinked and are not guessed into this journey.</p>}
  </section>
}

function RecordSelect({ label, list, selected, onChange, name, empty }) {
  return list.length ? <select aria-label={`Select journey ${label}`} value={selected ?? ''} onChange={event => onChange(event.target.value)}>
    {list.map(item => <option key={item.id} value={item.id}>{name(item)}</option>)}
  </select> : <span className="sales-process-empty">{empty}</span>
}
