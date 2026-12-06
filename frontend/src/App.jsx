import SalesProcessFlow from './SalesProcessFlow'//bpf import  kiya hai //
import { DoughnutChart, HorizontalBarChart, RevenueTrendChart } from './SalesCharts'
import { useEffect, useRef, useState } from 'react'//react k hooks import kiya hai
import { authFetch, clearSession, getTokenExpiry, login, logout, restoreSession } from './auth'
import './App.css'

const API_URL = 'http://localhost:5213/api/leads'
const CUSTOMERS_API_URL = 'http://localhost:5213/api/customers'
const PRODUCTS_API_URL = 'http://localhost:5213/api/products'
const OPPORTUNITIES_API_URL = 'http://localhost:5213/api/opportunities'
const QUOTES_API_URL = 'http://localhost:5213/api/quotes'
const ORDERS_API = "http://localhost:5213/api/orders";
const USERS_API_URL = 'http://localhost:5213/api/users/sales-reps'
const ASSISTANT_API_URL = 'http://localhost:5213/api/assistant/ask'
// UI-only portfolio preview. Vite's DEV guard removes this path from production builds.
const DEV_AUTH_BYPASS = import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEV_AUTH_BYPASS === 'true'
const PREVIEW_SESSION = { email: 'preview@salesflow.local', roles: ['Sales Rep'] }
const pageDescriptions = {
  Dashboard: 'A live overview of your sales activity and current pipeline.',
  Leads: 'Search and manage your potential customer records.',
  Customers: 'Maintain customer accounts and contact information.',
  Products: 'Manage the products and services available to your team.',
  Opportunities: 'Track deals, stages, expected close dates, and values.',
  Quotes: 'Prepare proposals and review quote approval status.',
  Orders: 'Review orders created from approved quotes.',
  'Sales Analytics': 'Explore current sales totals and record distributions.',
  'AI Assistant': 'Ask questions about current, read-only sales summaries.',
  'User Management': 'Create and manage Sales Rep access.',
  'Create Account': 'Create a Sales Rep account for your organization.',
}
//Ye variables backend ke alag-alag API endpoints ke addresses store karte hain
//jab frontend authFetch(API_URL) chalata hai, to woh http://localhost:5213/api/leads par request bhejta hai.
const navigation = [
  ['▦', 'Dashboard'],
  ['◎', 'Leads'],
  ['◇', 'Opportunities'],
  ['▤', 'Quotes'],
  ['▣', 'Orders'],
  ['♙', 'Customers'],
  ['□', 'Products'],
  ['▥', 'Sales Analytics'],
]//line no. 746 inhi value ko use karke sidebar links render karta hai
//map concepy hae emelemnt ke liye alag link ke vajay ek hi ui pattern ko arrat ke har itempar apply kiya jata hai
//sameple data hai for ui prototyping
const money = (n) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n)

function distinctValues(records, getValue) {
  return [...new Set(records.map(record => String(getValue(record) ?? '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
}

function countBy(records, getValue) {
  const counts = new Map()
  records.forEach(record => {
    const label = String(getValue(record) ?? '').trim() || 'Unknown'
    counts.set(label, (counts.get(label) || 0) + 1)
  })
  return [...counts].map(([label, value]) => ({ label, value }))
}

function applyRecordFilters(records, filters, getStatus, getSearchText) {
  const query = filters.search.trim().toLocaleLowerCase()
  const status = filters.status.toLocaleLowerCase()
  return records.filter(record => {
    const matchesSearch = !query || getSearchText(record).toLocaleLowerCase().includes(query)
    const matchesStatus = !status || String(getStatus(record) ?? '').toLocaleLowerCase() === status
    return matchesSearch && matchesStatus
  })
}

function buildRevenueTrend(orders) {
  const datedOrders = orders.map(order => ({
    amount: Number(order.totalAmount || 0),
    date: new Date(order.createdAt),
  })).filter(item => Number.isFinite(item.date.getTime()))
  const monthKeys = [...new Set(datedOrders.map(({ date }) => `${date.getUTCFullYear()}-${date.getUTCMonth()}`))]
  if (monthKeys.length < 2) return []

  const monthIndex = date => date.getUTCFullYear() * 12 + date.getUTCMonth()
  const latestIndex = Math.max(...datedOrders.map(item => monthIndex(item.date)))
  const firstIndex = Math.max(Math.min(...datedOrders.map(item => monthIndex(item.date))), latestIndex - 11)
  const buckets = new Map()
  for (let index = firstIndex; index <= latestIndex; index += 1) {
    const year = Math.floor(index / 12)
    const month = index % 12
    const date = new Date(Date.UTC(year, month, 1))
    buckets.set(index, { label: date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }), value: 0 })
  }
  datedOrders.forEach(({ amount, date }) => {
    const bucket = buckets.get(monthIndex(date))
    if (bucket) bucket.value += amount
  })
  return [...buckets.values()]
}

function DashboardKpiIcon({ name }) {
  const paths = {
    leads: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    opportunities: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
    quotes: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></>,
    orders: <><path d="m3 7 9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/></>,
    customers: <><circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/></>,
    inventory: <><path d="m12 3 9 5-9 5-9-5z"/><path d="M3 8v9l9 5 9-5V8M12 13v9"/></>,
    won: <><path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 6-7"/><path d="M16 6h5v5"/></>,
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

async function askAssistant(question, history = []) {
  const response = await authFetch(ASSISTANT_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, history }),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.message || 'The AI assistant could not answer that right now.')
  return {
    answer: result.answer || 'The assistant did not return an answer. Please try again.',
    source: result.source === 'local' ? 'local' : 'gemini',
  }
}
// indian currency meine convert karne ke liye function
function App() {
  const [session, setSession] = useState(() => DEV_AUTH_BYPASS ? PREVIEW_SESSION : null)
  const [sessionLoading, setSessionLoading] = useState(() => !DEV_AUTH_BYPASS)
  const [sessionError, setSessionError] = useState('')
  useEffect(() => {
    const expired = () => {
      if (DEV_AUTH_BYPASS) {
        setSession(PREVIEW_SESSION)
        setSessionError('')
      } else {
        setSession(null)
        setSessionError('Your session expired. Please sign in again.')
      }
    }
    window.addEventListener('auth-expired', expired)
    if (!DEV_AUTH_BYPASS) {
      restoreSession().then(setSession).catch(() => setSession(null)).finally(() => setSessionLoading(false))
    }
    return () => window.removeEventListener('auth-expired', expired)
  }, [])
  useEffect(() => {
    if (!session || DEV_AUTH_BYPASS) return undefined
    const expiresAt = Date.parse(getTokenExpiry() || '')
    if (!Number.isFinite(expiresAt)) return undefined
    const timer = window.setTimeout(() => {
      clearSession()
      setSession(null)
      setSessionError('Your session expired. Please sign in again.')
    }, Math.max(0, expiresAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [session])
  async function handleLogin(event) {
    event.preventDefault()
    setSessionError('')
    const data = new FormData(event.currentTarget)
    try { setSession(await login(data.get('email'), data.get('password'))) }
    catch (error) { setSessionError(error.message || 'Sign in failed.') }
  }
  function handleLogout() {
    setSession(null)
    setSessionError('')
    void logout()
  }
  if (sessionLoading) return <div className="auth-loading">Restoring your secure session…</div>
  if (!session) return <main className="login-screen"><form className="login-card" onSubmit={handleLogin}>
    <div className="login-brand"><img className="brand-mark" src="/salesflow-mark.svg" alt="" /><div><strong>SalesFlow</strong><small>Management System</small></div></div>
    <h1>Welcome back</h1><p>Sign in to continue to your workspace.</p>
    {sessionError && <div className="login-error" role="alert">{sessionError}</div>}
    <label>Email address<input name="email" type="email" autoComplete="username" maxLength="256" required /></label>
    <label>Password<input name="password" type="password" autoComplete="current-password" maxLength="128" required /></label>
    <button type="submit">Sign in</button>
  </form></main>
  return <SalesApp user={session} onLogout={handleLogout} />
}

function SalesApp({ user, onLogout }) {
  const isAdmin = user.roles.includes('Admin')
  const [activePage, setActivePage] = useState('Dashboard')
  const [recordFilters, setRecordFilters] = useState({
    Leads: { search: '', status: '' }, Customers: { search: '', status: '' },
    Products: { search: '', status: '' }, Opportunities: { search: '', status: '' },
    Quotes: { search: '', status: '' }, Orders: { search: '', status: '' },
  })
  const [customerArchiveFilter, setCustomerArchiveFilter] = useState('all')
  const [analyticsFilters, setAnalyticsFilters] = useState({ opportunityStage: '', quoteStatus: '' })
  const [workflowSelectedIds, setWorkflowSelectedIds] = useState({ lead: '', opportunity: '', quote: '', order: '' })
  const [convertingLead, setConvertingLead] = useState(null)
  const [convertingLeadBusy, setConvertingLeadBusy] = useState(false)
  const [leads, setLeads] = useState([])
  const [loadingLeads, setLoadingLeads] = useState(false)
  const [savingLead, setSavingLead] = useState(false)
  const [deletingLeadId, setDeletingLeadId] = useState(null)
  const [leadError, setLeadError] = useState('')
  const [customers, setCustomers] = useState([])
  const [loadingCustomers, setLoadingCustomers] = useState(false)
  const [customerError, setCustomerError] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)
  const [showCustomerForm, setShowCustomerForm] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [products, setProducts] = useState([])
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [productError, setProductError] = useState('')
  const [savingProduct, setSavingProduct] = useState(false)
  const [showProductForm, setShowProductForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [opportunities, setOpportunities] = useState([])
  const [loadingOpportunities, setLoadingOpportunities] = useState(false)
  const [opportunityError, setOpportunityError] = useState('')
  const [savingOpportunity, setSavingOpportunity] = useState(false)
  const [showOpportunityForm, setShowOpportunityForm] = useState(false)
  const [editingOpportunity, setEditingOpportunity] = useState(null)
  const [quotes, setQuotes] = useState([])
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [loadingQuotes, setLoadingQuotes] = useState(false)
  const [quoteError, setQuoteError] = useState('')
  const [savingQuote, setSavingQuote] = useState(false)
  const [showQuoteForm, setShowQuoteForm] = useState(false)
  const [editingQuote, setEditingQuote] = useState(null)
  const [showLeadForm, setShowLeadForm] = useState(false)
  const [editingLead, setEditingLead] = useState(null)
  const [orderError, setOrderError] = useState('')
  const [showOrderForm, setShowOrderForm] = useState(false)
  const [editingOrder, setEditingOrder] = useState(null)
  const [savingOrder, setSavingOrder] = useState(false)
  const [assistantQuestion, setAssistantQuestion] = useState('')
  const [assistantAnswer, setAssistantAnswer] = useState('')
  const [assistantAnswerSource, setAssistantAnswerSource] = useState('gemini')
  const [assistantError, setAssistantError] = useState('')
  const [assistantLoading, setAssistantLoading] = useState(false)
  const [assistantPopupOpen, setAssistantPopupOpen] = useState(false)
  const [assistantMessages, setAssistantMessages] = useState([])
  const [assistantPopupQuestion, setAssistantPopupQuestion] = useState('')
  const [assistantPopupError, setAssistantPopupError] = useState('')
  const [assistantPopupLoading, setAssistantPopupLoading] = useState(false)
  const assistantPopupInputRef = useRef(null)
  const assistantPopupToggleRef = useRef(null)
  const assistantPopupMessagesRef = useRef(null)
  const assistantPopupRequestInFlightRef = useRef(false)
  const assistantPopupFailedQuestionRef = useRef(null)
  const assistantPopupSessionRef = useRef(0)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [creatingSalesRep, setCreatingSalesRep] = useState(false)
  const [userManagementError, setUserManagementError] = useState('')
  const [userManagementSuccess, setUserManagementSuccess] = useState('')
  const [createdSalesRepEmail, setCreatedSalesRepEmail] = useState('')
//use satate variables hain isme actiice page matlab abhi kon sa page select hua hai
// or set actice page ..page ko change karne s funtion hsi
// jab user sidebar meine lead click akrta hai to setactivepage("lead") call ho jata hai react state update akar detaa hai

  async function loadLeads() {
    setLoadingLeads(true)
    setLeadError('')

    try {
      const response = await authFetch(API_URL)

      if (!response.ok) {
        throw new Error('Failed to load leads')
      }

      setLeads(await response.json())
    } catch {
      setLeadError('Could not load leads. Check whether the backend is running.')
    } finally {
      setLoadingLeads(false)
    }
  }
// ye function backend se lead retrieve karta hai
//async function ke andar asynchronization ooperation ho sakta hai

  async function createSalesRep(event) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setUserManagementError('')
    setUserManagementSuccess('')
    if (data.get('password') !== data.get('confirmPassword')) {
      setUserManagementError('The passwords do not match.')
      return
    }
    setCreatingSalesRep(true)
    try {
      const response = await authFetch(USERS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.get('email'), password: data.get('password') }),
      })
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.message || 'Could not create the Sales Rep account.')
      }
      const result = await response.json()
      form.reset()
      setCreatedSalesRepEmail(result.email)
      setUserManagementSuccess('The Sales Rep account was created successfully.')
    } catch (error) {
      setUserManagementError(error.message || 'Could not create the Sales Rep account.')
    } finally {
      setCreatingSalesRep(false)
    }
  }

  useEffect(() => {
    // These existing loaders set pending flags and then fetch current records.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadLeads()
    loadCustomers()
    loadProducts()
    loadOpportunities()
    loadQuotes()
    loadOrders()
  }, [])


  async function loadCustomers() {
    setLoadingCustomers(true)
    setCustomerError('')

    try {
      const response = await authFetch(CUSTOMERS_API_URL)

      if (!response.ok) {
        throw new Error('Failed to load customers')
      }

      setCustomers(await response.json())
    } catch {
      setCustomerError('Could not load customers. Check whether the backend is running.')
    } finally {
      setLoadingCustomers(false)
    }
  }
//reload cutoer records when the coutomer page is slected
  useEffect(() => {
    if (activePage === 'Customers') {
      loadCustomers()
    }
  }, [activePage])

  async function loadProducts() {
    setLoadingProducts(true)
    setProductError('')

    try {
      const response = await authFetch(PRODUCTS_API_URL)

      if (!response.ok) {
        throw new Error('Failed to load products')
      }

      setProducts(await response.json())
    } catch {
      setProductError('Could not load products. Check whether the backend is running.')
    } finally {
      setLoadingProducts(false)
    }
  }

  useEffect(() => {
    if (activePage === 'Products') {
      loadProducts()
    }
  }, [activePage])

  async function loadOpportunities() {
    setLoadingOpportunities(true)
    setOpportunityError('')

    try {
      const response = await authFetch(OPPORTUNITIES_API_URL)

      if (!response.ok) {
        throw new Error('Failed to load opportunities')
      }

      setOpportunities(await response.json())
    } catch {
      setOpportunityError('Could not load opportunities. Check the backend.')
    } finally {
      setLoadingOpportunities(false)
    }
  }

  useEffect(() => {
    if (activePage === 'Opportunities') {
      loadOpportunities()
      loadCustomers()
    }
  }, [activePage])

  async function loadQuotes() {
    setLoadingQuotes(true)
    setQuoteError('')

    try {
      const response = await authFetch(QUOTES_API_URL)

      if (!response.ok) {
        throw new Error('Failed to load quotes')
      }

      setQuotes(await response.json())
    } catch {
      setQuoteError('Could not load quotes. Check the backend.')
    } finally {
      setLoadingQuotes(false)
    }
  }

  const loadOrders = async () => {
    setLoadingOrders(true)
    setOrderError('')
    try {
      const response = await authFetch(ORDERS_API);

      if (!response.ok) {
        throw new Error("Failed to load orders");
      }

      const data = await response.json();
      setOrders(data);
    } catch {
      setOrderError('Could not load orders. Check the backend and try again.')
    } finally {
      setLoadingOrders(false)
    }
  };

  useEffect(() => {
    if (activePage === 'Quotes') {
      loadQuotes()
      loadOpportunities()
    }

    if (activePage === 'Orders') {
      loadOrders()
      loadQuotes()
    }
  }, [activePage])



  function openNewLeadForm() {
    setEditingLead(null)//indicate karta hai ki abhi kisi existing lead ko edit nahi kar rahe.
    setLeadError('')
    setShowLeadForm(true)//form ko visible karta hai.
  }

  function openEditLeadForm(lead) {
    setEditingLead(lead)//selected record ko store karta hai.
    setLeadError('')//error clear
    setShowLeadForm(true)//form open karta hai.
  }

  function closeLeadForm() {
    setShowLeadForm(false)
    setEditingLead(null)
    setLeadError('')
  }//Isse agali baar New Lead click karne par purane lead ki details galti se form mein nahi bachi rehti.
  // Create a new lead or update the selected lead through the API
  async function saveLead(leadData) {
    setSavingLead(true)
    setLeadError('')

    try {
      const isEditing = editingLead !== null//Ye check karta hai ki selected lead pehle se exist karti hai ya nahi
      const url = isEditing ? `${API_URL}/${editingLead.id}` : API_URL

      const response = await authFetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(leadData),
      })

      if (!response.ok) {
        throw new Error('Could not save lead')
      }

      const savedLead = await response.json()

      if (isEditing) {
        setLeads(current =>
          current.map(item => item.id === savedLead.id ? savedLead : item)
        )
      } else {
        setLeads(current => [...current, savedLead])
      }
      setWorkflowSelectedIds(current => ({ ...current, lead: String(savedLead.id), opportunity: '', quote: '', order: '' }))

      closeLeadForm()
    } catch {
      setLeadError('Could not save lead. Check the backend and try again.')
    } finally {
      setSavingLead(false)
    }
  }

  async function convertLead(lead, details) {
    setConvertingLeadBusy(true)
    setLeadError('')
    try {
      const response = await authFetch(`${API_URL}/${lead.id}/convert`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(details),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.message || 'Could not convert this lead.')
      setLeads(current => current.map(item => item.id === payload.lead.id ? payload.lead : item))
      setCustomers(current => [...current.filter(item => item.id !== payload.customer.id), payload.customer])
      setOpportunities(current => [...current.filter(item => item.id !== payload.opportunity.id), payload.opportunity])
      setWorkflowSelectedIds({ lead: String(payload.lead.id), opportunity: String(payload.opportunity.id), quote: '', order: '' })
      setConvertingLead(null)
      setActivePage('Opportunities')
    } catch (error) {
      setLeadError(error.message || 'Could not convert this lead.')
    } finally {
      setConvertingLeadBusy(false)
    }
  }

  async function deleteLead(lead) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${lead.name}"? This cannot be undone.`
    )

    if (!confirmed) return

    setDeletingLeadId(lead.id)
    setLeadError('')

    try {
      const response = await authFetch(`${API_URL}/${lead.id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Could not delete lead')
      }

      setLeads(current => current.filter(item => item.id !== lead.id))

      if (editingLead?.id === lead.id) {
        closeLeadForm()
      }
    } catch {
      setLeadError('Could not delete lead. Check the backend and try again.')
    } finally {
      setDeletingLeadId(null)
    }
  }

  async function saveCustomer(customerData) {
    setSavingCustomer(true)
    setCustomerError('')

    try {
      const isEditing = editingCustomer !== null
      const url = isEditing
        ? `${CUSTOMERS_API_URL}/${editingCustomer.id}`
        : CUSTOMERS_API_URL

      const response = await authFetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(customerData),
      })

      if (!response.ok) {
        throw new Error('Could not save customer')
      }

      const savedCustomer = await response.json()

      if (isEditing) {
        setCustomers(current =>
          current.map(item =>
            item.id === savedCustomer.id ? savedCustomer : item
          )
        )
      } else {
        setCustomers(current => [...current, savedCustomer])
      }

      setShowCustomerForm(false)
      setEditingCustomer(null)
    } catch {
      setCustomerError('Could not save customer. Check the backend and try again.')
    } finally {
      setSavingCustomer(false)
    }
  }

  async function archiveCustomer(customer) {
    const confirmed = window.confirm(
      `Archive "${customer.name}"? Existing opportunities, quotes, and orders will be retained. This customer will no longer be available for new sales activity.`
    )

    if (!confirmed) return

    setCustomerError('')

    try {
      const response = await authFetch(`${CUSTOMERS_API_URL}/${customer.id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Could not archive customer')
      }

      setCustomers(current =>
        current.map(item => item.id === customer.id ? { ...item, isArchived: true } : item)
      )
    } catch {
      setCustomerError('Could not archive customer. Check the backend and try again.')
    }
  }

  async function restoreCustomer(customer) {
    setCustomerError('')
    try {
      const response = await authFetch(`${CUSTOMERS_API_URL}/${customer.id}/restore`, { method: 'POST' })
      if (!response.ok) throw new Error('Could not restore customer')
      setCustomers(current => current.map(item => item.id === customer.id ? { ...item, isArchived: false } : item))
    } catch {
      setCustomerError('Could not restore customer. Check the backend and try again.')
    }
  }

  async function saveProduct(productData) {
    setSavingProduct(true)
    setProductError('')

    try {
      const isEditing = editingProduct !== null
      const url = isEditing
        ? `${PRODUCTS_API_URL}/${editingProduct.id}`
        : PRODUCTS_API_URL

      const response = await authFetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(productData),
      })

      if (!response.ok) {
        throw new Error('Could not save product')
      }

      const savedProduct = await response.json()

      if (isEditing) {
        setProducts(current =>
          current.map(item =>
            item.id === savedProduct.id ? savedProduct : item
          )
        )
      } else {
        setProducts(current => [...current, savedProduct])
      }

      setShowProductForm(false)
      setEditingProduct(null)
    } catch {
      setProductError('Could not save product. Check the backend and try again.')
    } finally {
      setSavingProduct(false)
    }
  }

  async function deleteProduct(product) {
    if (!window.confirm(`Delete "${product.name}"?`)) return

    setProductError('')

    try {
      const response = await authFetch(`${PRODUCTS_API_URL}/${product.id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Could not delete product')
      }

      setProducts(current =>
        current.filter(item => item.id !== product.id)
      )

      if (editingProduct?.id === product.id) {
        setShowProductForm(false)
        setEditingProduct(null)
      }
    } catch {
      setProductError('Could not delete product. Check the backend and try again.')
    }
  }

  async function saveOpportunity(data) {
    setSavingOpportunity(true)
    setOpportunityError('')

    try {
      const isEditing = editingOpportunity !== null
      const url = isEditing
        ? `${OPPORTUNITIES_API_URL}/${editingOpportunity.id}`
        : OPPORTUNITIES_API_URL

      const response = await authFetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const message = await response.text()
        throw new Error(message || 'Could not save opportunity')
      }

      const savedOpportunity = await response.json()
      await loadOpportunities()
      if (savedOpportunity.leadId) setWorkflowSelectedIds(current => ({ ...current, lead: String(savedOpportunity.leadId), opportunity: String(savedOpportunity.id), quote: '', order: '' }))
      setShowOpportunityForm(false)
      setEditingOpportunity(null)
    } catch (error) {
      setOpportunityError(error.message || 'Could not save opportunity.')
    } finally {
      setSavingOpportunity(false)
    }
  }

  async function deleteOpportunity(opportunity) {
    if (!window.confirm(`Delete "${opportunity.name}"?`)) return

    setOpportunityError('')

    try {
      const response = await authFetch(
        `${OPPORTUNITIES_API_URL}/${opportunity.id}`,
        { method: 'DELETE' }
      )

      if (!response.ok) {
        throw new Error('Could not delete opportunity')
      }

      setOpportunities(current =>
        current.filter(item => item.id !== opportunity.id)
      )
    } catch (error) {
      setOpportunityError(error.message || 'Could not delete opportunity.')
    }
  }

  async function saveQuote(data) {
    setSavingQuote(true)
    setQuoteError('')

    try {
      const isEditing = editingQuote !== null
      const url = isEditing
        ? `${QUOTES_API_URL}/${editingQuote.id}`
        : QUOTES_API_URL

      const response = await authFetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        throw new Error(await response.text() || 'Could not save quote')
      }

      const savedQuote = await response.json()
      await loadQuotes()
      setWorkflowSelectedIds(current => ({ ...current, opportunity: String(savedQuote.opportunityId), quote: String(savedQuote.id), order: '' }))
      setShowQuoteForm(false)
      setEditingQuote(null)
    } catch (error) {
      setQuoteError(error.message || 'Could not save quote.')
    } finally {
      setSavingQuote(false)
    }
  }

  async function deleteQuote(quote) {
    if (!window.confirm(`Delete quote "${quote.quoteNumber}"?`)) return

    setQuoteError('')

    try {
      const response = await authFetch(`${QUOTES_API_URL}/${quote.id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Could not delete quote')
      }

      setQuotes(current => current.filter(item => item.id !== quote.id))
    } catch (error) {
      setQuoteError(error.message || 'Could not delete quote.')
    }
  }



  async function saveOrder(data) {
    setSavingOrder(true)
    setOrderError('')

    try {
      const isEditing = editingOrder !== null
      const url = isEditing
        ? `${ORDERS_API}/${editingOrder.id}`
        : ORDERS_API

      const response = await authFetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        throw new Error(
          await response.text() || 'Could not save order'
        )
      }

      let savedOrderId = editingOrder?.id
      if (!isEditing) {
        const savedOrder = await response.json()
        savedOrderId = savedOrder.id
      }

      await loadOrders()
      if (savedOrderId) setWorkflowSelectedIds(current => ({ ...current, order: String(savedOrderId) }))
      setShowOrderForm(false)
      setEditingOrder(null)
    } catch (error) {
      setOrderError(error.message || 'Could not save order.')
    } finally {
      setSavingOrder(false)
    }
  }


  async function deleteOrder(order) {
    if (!window.confirm(`Delete order "${order.orderNumber}"?`)) return

    setOrderError('')

    try {
      const response = await authFetch(`${ORDERS_API}/${order.id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Could not delete order')
      }

      setOrders(current => current.filter(item => item.id !== order.id))
    } catch (error) {
      setOrderError(error.message || 'Could not delete order.')
    }
  }

  async function answerSalesQuestion() {
    const question = assistantQuestion.trim()
    setAssistantError('')
    if (!question) {
      setAssistantError('Enter a sales question first.')
      return
    }
    if (question.length > 1000) {
      setAssistantError('Questions must be 1,000 characters or fewer.')
      return
    }

    setAssistantLoading(true)
    setAssistantAnswer('')
    try {
      const result = await askAssistant(question)
      setAssistantAnswer(result.answer)
      setAssistantAnswerSource(result.source)
    } catch (error) {
      setAssistantError(error.message || 'Could not reach the AI assistant. Check your connection and try again.')
    } finally {
      setAssistantLoading(false)
    }
  }

  async function sendPopupQuestion(event) {
    event.preventDefault()
    if (assistantPopupRequestInFlightRef.current) return
    const question = assistantPopupQuestion.trim()
    setAssistantPopupError('')
    if (!question) {
      setAssistantPopupError('Enter a question before sending.')
      assistantPopupInputRef.current?.focus()
      return
    }
    if (question.length > 1000) {
      setAssistantPopupError('Questions must be 1,000 characters or fewer.')
      return
    }

    assistantPopupRequestInFlightRef.current = true
    const conversationSession = assistantPopupSessionRef.current
    setAssistantPopupLoading(true)
    const completedHistory = []
    for (let index = 0; index < assistantMessages.length - 1; index += 1) {
      const userMessage = assistantMessages[index]
      const assistantMessage = assistantMessages[index + 1]
      if (userMessage.role === 'user' && assistantMessage.role === 'assistant') {
        completedHistory.push(
          { role: 'user', content: userMessage.content.slice(0, 2000) },
          { role: 'model', content: assistantMessage.content.slice(0, 2000) },
        )
        index += 1
      }
    }
    let history = completedHistory.slice(-8)
    while (history.reduce((total, message) => total + message.content.length, 0) > 8000) {
      history = history.slice(2)
    }
    if (assistantPopupFailedQuestionRef.current !== question) {
      setAssistantMessages(current => [...current, { role: 'user', content: question }])
    }
    setAssistantPopupQuestion('')
    try {
      const result = await askAssistant(question, history)
      if (assistantPopupSessionRef.current === conversationSession) {
        setAssistantMessages(current => [...current, { role: 'assistant', content: result.answer, source: result.source }])
      }
      assistantPopupFailedQuestionRef.current = null
    } catch (error) {
      if (assistantPopupSessionRef.current === conversationSession) {
        assistantPopupFailedQuestionRef.current = question
        setAssistantPopupQuestion(question)
        setAssistantPopupError(error.message || 'Could not reach the assistant. Please retry or ask another question.')
      }
    } finally {
      assistantPopupRequestInFlightRef.current = false
      if (assistantPopupSessionRef.current === conversationSession) setAssistantPopupLoading(false)
    }
  }

  useEffect(() => {
    if (assistantPopupOpen) assistantPopupInputRef.current?.focus()
  }, [assistantPopupOpen])

  useEffect(() => {
    const list = assistantPopupMessagesRef.current
    if (assistantPopupOpen && list) list.scrollTop = list.scrollHeight
  }, [assistantMessages, assistantPopupLoading, assistantPopupOpen])

  function closeAssistantPopup() {
    assistantPopupSessionRef.current += 1
    setAssistantPopupOpen(false)
    setAssistantMessages([])
    setAssistantPopupQuestion('')
    setAssistantPopupError('')
    setAssistantPopupLoading(false)
    assistantPopupFailedQuestionRef.current = null
    window.requestAnimationFrame(() => assistantPopupToggleRef.current?.focus())
  }

  function clearAssistantPopupConversation() {
    assistantPopupSessionRef.current += 1
    setAssistantMessages([])
    setAssistantPopupQuestion('')
    setAssistantPopupError('')
    setAssistantPopupLoading(false)
    assistantPopupFailedQuestionRef.current = null
  }

  const totalProductValue = products.reduce(
    (sum, product) =>
      sum + Number(product.price || 0) * Number(product.stock || 0),
    0
  )

  const wonOpportunities = opportunities.filter(
    opportunity => opportunity.stage?.toLowerCase() === 'won'
  ).length

  const totalRevenue = orders.reduce(
    (sum, order) => sum + Number(order.totalAmount || 0),
    0
  )

  const opportunityValueByStage = source => countBy(source, opportunity => opportunity.stage).map(({ label }) => ({
    label,
    value: source.filter(opportunity => (opportunity.stage || 'Unknown') === label)
      .reduce((sum, opportunity) => sum + Number(opportunity.value || 0), 0),
  }))
  const analyticsOpportunities = opportunities.filter(opportunity =>
    !analyticsFilters.opportunityStage || String(opportunity.stage || '').toLocaleLowerCase() === analyticsFilters.opportunityStage.toLocaleLowerCase()
  )
  const analyticsQuotes = quotes.filter(quote =>
    !analyticsFilters.quoteStatus || String(quote.status || '').toLocaleLowerCase() === analyticsFilters.quoteStatus.toLocaleLowerCase()
  )
  const analyticsStageData = opportunityValueByStage(analyticsOpportunities)
  const analyticsQuoteStatusData = countBy(analyticsQuotes, quote => quote.status)
  const analyticsApprovedQuoteCount = analyticsQuotes.filter(quote => quote.status?.toLowerCase() === 'approved').length
  const revenueTrend = buildRevenueTrend(orders)

  const filteredLeads = applyRecordFilters(leads, recordFilters.Leads, lead => lead.status, lead => [lead.name, lead.company, lead.email, lead.source].join(' '))
  const filteredCustomers = applyRecordFilters(customers, recordFilters.Customers, customer => customer.status, customer => [customer.name, customer.company, customer.email, customer.phone, customer.industry].join(' '))
    .filter(customer => customerArchiveFilter === 'all' || (customerArchiveFilter === 'archived' ? customer.isArchived : !customer.isArchived))
  const filteredProducts = applyRecordFilters(products, recordFilters.Products, product => product.status, product => [product.name, product.sku, product.category].join(' '))
  const filteredOpportunities = applyRecordFilters(opportunities, recordFilters.Opportunities, opportunity => opportunity.stage, opportunity => [opportunity.name, opportunity.customer?.name, opportunity.customer?.company, opportunity.customer?.email].join(' '))
  const filteredQuotes = applyRecordFilters(quotes, recordFilters.Quotes, quote => quote.status, quote => [quote.quoteNumber, quote.opportunity?.name, quote.opportunity?.customer?.name, quote.opportunity?.customer?.company, quote.opportunity?.customer?.email].join(' '))
  const filteredOrders = applyRecordFilters(orders, recordFilters.Orders, order => order.status, order => [order.orderNumber, order.quote?.quoteNumber, order.quote?.opportunity?.customer?.name, order.quote?.opportunity?.customer?.company].join(' '))

  function updateRecordFilter(page, key, value) {
    setRecordFilters(current => ({ ...current, [page]: { ...current[page], [key]: value } }))
  }

  const selectedJourneyLead = leads.find(lead => String(lead.id) === String(workflowSelectedIds.lead))
  const selectedJourneyOpportunity = opportunities.find(item => String(item.id) === String(workflowSelectedIds.opportunity) && String(item.leadId) === String(selectedJourneyLead?.id))
    || opportunities.find(item => String(item.leadId) === String(selectedJourneyLead?.id))
  const selectedJourneyQuote = quotes.find(item => String(item.id) === String(workflowSelectedIds.quote) && String(item.opportunityId) === String(selectedJourneyOpportunity?.id))
    || quotes.find(item => String(item.opportunityId) === String(selectedJourneyOpportunity?.id))

  function renderSalesProcessFlow() {
    return (
      <SalesProcessFlow
        leads={leads} opportunities={opportunities} quotes={quotes} orders={orders}
        loading={loadingLeads || loadingOpportunities || loadingQuotes || loadingOrders}
        selectedIds={workflowSelectedIds}
        onSelectLead={id => setWorkflowSelectedIds({ lead: id, opportunity: '', quote: '', order: '' })}
        onSelectRecord={(entity, id) => setWorkflowSelectedIds(current => ({ ...current, [entity]: id, ...(entity === 'opportunity' ? { quote: '', order: '' } : entity === 'quote' ? { order: '' } : {}) }))}
        onNavigate={page => setActivePage(page)}
      />
    )
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className="sidebar">
        <button
          type="button"
          className="sidebar-toggle"
          onClick={() => setSidebarCollapsed(prev => !prev)}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? '☰' : '‹'}
        </button>
        <div className="brand">
          <img className="brand-mark" src="/salesflow-mark.svg" alt="" />
          <div><h2>SalesFlow</h2><span>Management System</span></div>
        </div>

        <p className="nav-heading">WORKSPACE</p>

        <nav>{/* Render sidebar links from the navigation array */}
          {(isAdmin ? [...navigation, ['♙', 'User Management']] : navigation).map(([icon, label]) => (
            <a
              href="#"
              key={label}
              className={`nav-link ${activePage === label ? 'active' : ''}`}
              onClick={e => {
                e.preventDefault()
                setActivePage(label)
                closeLeadForm()
              }}
            >
              <span className="nav-icon">{icon}</span>{label}
            </a>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <strong>Need assistance?</strong>
            <p>Ask the AI assistant for sales insights.</p>
            <button onClick={() => setActivePage('AI Assistant')}>
              Ask AI Assistant ↗
            </button>
          </div>
          <div className="profile">
            <div className="avatar">{(user.email || 'U').slice(0, 2).toUpperCase()}</div>
            <div><strong>{user.email}</strong><span>{user.roles.join(', ')}</span></div>
            <button type="button" className="logout-button" onClick={onLogout}>Sign out</button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace <span aria-hidden="true">/</span> {activePage}</span>
            <h1>{activePage}</h1>
            <p className="page-description">{pageDescriptions[activePage]}</p>
          </div>
          <div className="topbar-right">
            {activePage === 'Leads' && (
              <button
                className="primary-button"
                onClick={showLeadForm ? closeLeadForm : openNewLeadForm}
              >
                {showLeadForm ? 'Cancel' : '+ New Lead'}
              </button>
            )}

            {activePage === 'Customers' && (
              <button
                className="primary-button"
                onClick={() => {
                  setEditingCustomer(null)
                  setCustomerError('')
                  setShowCustomerForm(true)
                }}
              >
                + New Customer
              </button>
            )}

            {activePage === 'Products' && (
              <button
                className="primary-button"
                onClick={() => {
                  setEditingProduct(null)
                  setProductError('')
                  setShowProductForm(true)
                }}
              >
                + New Product
              </button>
            )}

            {activePage === 'Opportunities' && (
              <button
                className="primary-button"
                onClick={() => {
                  setEditingOpportunity(null)
                  setOpportunityError('')
                  setShowOpportunityForm(true)
                }}
              >
                + New Opportunity
              </button>
            )}

            {activePage === 'Quotes' && (
              <button
                className="primary-button"
                onClick={() => {
                  setEditingQuote(null)
                  setQuoteError('')
                  setShowQuoteForm(true)
                }}
              >
                + New Quote
              </button>
            )}

            {activePage === 'Orders' && (
              <button className="primary-button" onClick={() => {
                setEditingOrder(null)
                setShowOrderForm(true)
              }}>
                + Create Order
              </button>
            )}

          </div>
        </header>
        {['Leads', 'Opportunities', 'Quotes', 'Orders'].includes(activePage) && renderSalesProcessFlow()}

        {activePage === 'Sales Analytics' && (
          <section className="analytics-page">
            <div className="analytics-filters" role="search" aria-label="Filter analytics charts">
              <label>
                <span>Opportunity stage</span>
                <select value={analyticsFilters.opportunityStage} onChange={event => setAnalyticsFilters(current => ({ ...current, opportunityStage: event.target.value }))}>
                  <option value="">All stages</option>
                  {distinctValues(opportunities, opportunity => opportunity.stage).map(stage => <option key={stage} value={stage}>{stage}</option>)}
                </select>
              </label>
              <label>
                <span>Quote status</span>
                <select value={analyticsFilters.quoteStatus} onChange={event => setAnalyticsFilters(current => ({ ...current, quoteStatus: event.target.value }))}>
                  <option value="">All statuses</option>
                  {distinctValues(quotes, quote => quote.status).map(status => <option key={status} value={status}>{status}</option>)}
                </select>
              </label>
              {(analyticsFilters.opportunityStage || analyticsFilters.quoteStatus) && (
                <button type="button" className="filter-clear" onClick={() => setAnalyticsFilters({ opportunityStage: '', quoteStatus: '' })}>Clear filters</button>
              )}
            </div>

            <section className="stats-grid analytics-kpis" aria-label="Sales performance summary">
              {[
                ['Total Revenue', money(totalRevenue), 'All recorded orders'],
                ['Total Orders', orders.length, 'All recorded orders'],
                ['Opportunities', analyticsOpportunities.length, analyticsFilters.opportunityStage ? `Stage: ${analyticsFilters.opportunityStage}` : 'All stages'],
                ['Approved Quotes', analyticsApprovedQuoteCount, analyticsFilters.quoteStatus ? `Status: ${analyticsFilters.quoteStatus}` : 'All statuses'],
              ].map(([label, value, note]) => (
                <article className="stat-card analytics-stat-card" key={label}>
                  <div className="stat-top"><span>{label}</span><span className="analytics-kpi-mark" aria-hidden="true" /></div>
                  <h3>{value}</h3>
                  <p>{note}</p>
                </article>
              ))}
            </section>

            <section className="content-grid analytics-charts-grid">
              <article className="panel chart-panel analytics-chart-panel analytics-revenue-panel">
                <div className="panel-heading"><div><span className="analytics-chart-eyebrow">Revenue</span><h2>Monthly order revenue</h2><p>Recorded order totals by creation month. A trend appears only when dated orders span at least two months.</p></div></div>
                <RevenueTrendChart data={revenueTrend} loading={loadingOrders} error={orderError} />
              </article>

              <article className="panel chart-panel analytics-chart-panel analytics-pipeline-panel">
                <div className="panel-heading"><div><span className="analytics-chart-eyebrow">Pipeline</span><h2>Opportunity value by stage</h2><p>Current opportunity values grouped by the stage recorded in each opportunity.</p></div></div>
                <HorizontalBarChart data={analyticsStageData} formatValue={value => money(value)} loading={loadingOpportunities} error={opportunityError} emptyMessage="No opportunities match the selected stage filter." />
              </article>

              <article className="panel chart-panel analytics-chart-panel analytics-quotes-panel">
                <div className="panel-heading"><div><span className="analytics-chart-eyebrow">Proposals</span><h2>Quote status</h2><p>Current quote count by status, using the selected status filter.</p></div></div>
                <DoughnutChart data={analyticsQuoteStatusData} loading={loadingQuotes} error={quoteError} emptyMessage="No quotes match the selected status filter." />
              </article>

              <article className="panel business-insights analytics-chart-panel analytics-insights-panel">
                <div className="panel-heading"><div><span className="analytics-chart-eyebrow">At a glance</span><h2>Sales insights</h2><p>Summaries are calculated from the currently loaded records.</p></div></div>
                <div className="insights-list">
                  <div className="insight-item"><strong>Recorded revenue</strong><p>{money(totalRevenue)} across {orders.length} recorded order{orders.length === 1 ? '' : 's'}.</p></div>
                  <div className="insight-item"><strong>Quote approvals</strong><p>{analyticsQuotes.length ? `${Math.round((analyticsApprovedQuoteCount / analyticsQuotes.length) * 100)}% of matching quotes are approved.` : 'No quotes match the selected status filter.'}</p></div>
                  <div className="insight-item"><strong>Won opportunities</strong><p>{analyticsOpportunities.length ? `${analyticsOpportunities.filter(item => item.stage?.toLowerCase() === 'won').length} of ${analyticsOpportunities.length} matching opportunities are won.` : 'No opportunities match the selected stage filter.'}</p></div>
                  <div className="insight-item"><strong>Pipeline coverage</strong><p>{analyticsOpportunities.length} matching opportunit{analyticsOpportunities.length === 1 ? 'y' : 'ies'} in the selected stage view.</p></div>
                </div>
              </article>
            </section>
          </section>
        )}

        {activePage === 'Dashboard' && (
          <>

            <div className="dashboard-hero">
              <div className="hero-eyebrow">Sales Management Workspace</div>
              <h1>Welcome to SalesFlow</h1>
              <p>
                Track leads, manage opportunities, review quotes,
                and turn sales into successful orders.
              </p>
            </div>

            <section className="stats-grid dashboard-kpi-grid" aria-label="Sales overview metrics">
              {[
                { label: 'Total Leads', value: leads.length, detail: 'All registered leads', icon: 'leads', tone: 'blue' },
                { label: 'Opportunities', value: opportunities.length, detail: 'All opportunities', icon: 'opportunities', tone: 'teal' },
                { label: 'Pending Quotes', value: quotes.filter(q => q.status?.toLowerCase() === 'pending').length, detail: 'Awaiting review', icon: 'quotes', tone: 'amber' },
                { label: 'Orders Created', value: orders.length, detail: 'All created orders', icon: 'orders', tone: 'purple' },
                { label: 'Total Customers', value: customers.length, detail: 'All customer records', icon: 'customers', tone: 'coral' },
                { label: 'Inventory Value', value: money(totalProductValue), detail: 'Current product value', icon: 'inventory', tone: 'blue' },
                { label: 'Won Opportunities', value: wonOpportunities, detail: 'Current won deals', icon: 'won', tone: 'purple' },
              ].map(({ label, value, detail, icon, tone }) => (
                <article className={`stat-card dashboard-kpi-card tone-${tone}${label === 'Inventory Value' ? ' is-currency-value' : ''}`} key={label}>
                  <div className="dashboard-kpi-heading">
                    <span className="stat-icon"><DashboardKpiIcon name={icon} /></span>
                    <span className="dashboard-kpi-label">{label}</span>
                  </div>
                  <h3>{value}</h3>
                  <p>{detail}</p>
                </article>
              ))}
            </section>
            <section className="content-grid">
              <article className="panel activity-panel">
                <div className="panel-heading">
                  <div><h2>Recent Activity</h2><p>Latest updates from your sales team</p></div>
                </div>
                <div className="activity-table">
                  <div className="table-row table-header">
                    <span>NAME / ACCOUNT</span><span>ACTIVITY</span><span>STATUS</span>
                  </div>
                  {[
                    ...leads.map(lead => ({
                      name: lead.name,
                      detail: 'Lead created',
                      date: lead.createdAt
                        ? new Date(lead.createdAt).toLocaleDateString()
                        : 'Recorded lead',
                      status: lead.status || 'New',
                      sortDate: lead.createdAt
                        ? new Date(lead.createdAt).getTime()
                        : 0,
                    })),
                    ...quotes.map(quote => ({
                      name:
                        quote.opportunity?.customer?.company ||
                        quote.opportunity?.customer?.name ||
                        quote.quoteNumber ||
                        'Quote',
                      detail: 'Quote created',
                      date: quote.createdAt
                        ? new Date(quote.createdAt).toLocaleDateString()
                        : 'Recorded quote',
                      status: quote.status || 'Pending',
                      sortDate: quote.createdAt
                        ? new Date(quote.createdAt).getTime()
                        : 0,
                    })),
                    ...orders.map(order => ({
                      name:
                        order.quote?.opportunity?.customer?.company ||
                        order.quote?.opportunity?.customer?.name ||
                        order.orderNumber ||
                        'Order',
                      detail: 'Order created',
                      date: order.createdAt
                        ? new Date(order.createdAt).toLocaleDateString()
                        : 'Recorded order',
                      status: order.status || 'Created',
                      sortDate: order.createdAt
                        ? new Date(order.createdAt).getTime()
                        : 0,
                    })),
                  ]
                    .sort((a, b) => b.sortDate - a.sortDate)
                    .slice(0, 4)
                    .map((a, index) => (
                      <div
                        className="table-row"
                        key={`${a.detail}-${a.name}-${index}`}
                      >
                        <div>
                          <strong>{a.name}</strong>
                          <small>{a.date}</small>
                        </div>
                        <span>{a.detail}</span>
                        <span>
                          <span
                            className={`status status-${String(a.status)
                              .toLowerCase()
                              .replace(' ', '-')}`}
                          >
                            {a.status}
                          </span>
                        </span>
                      </div>
                    ))}
                </div>
              </article>

              <article className="panel pipeline-panel">
                <div className="panel-heading">
                  <div><h2>Opportunity Value by Stage</h2><p>Actual opportunity values grouped by their current stage</p></div>
                </div>
                <div className="pipeline-total">
                  <span>Total opportunity value</span>
                  <strong>{money(opportunities.reduce((sum, opportunity) => sum + Number(opportunity.value || 0), 0))}</strong>
                </div>
                <HorizontalBarChart
                  data={opportunityValueByStage(opportunities)}
                  formatValue={value => money(value)}
                  loading={loadingOpportunities}
                  error={opportunityError}
                  emptyMessage="No opportunity values are available yet."
                />
              </article>
            </section>
          </>
        )}

        {activePage === 'Leads' && (
          <section className="panel leads-panel">
            <div className="panel-heading">
              <div><h2>All Leads</h2><p>Manage and track your potential customers.</p></div>
            </div>

            {leadError && <p role="alert">{leadError}</p>}

            {showLeadForm && (
              <LeadForm
                key={editingLead?.id ?? 'new-lead'}
                initialLead={editingLead}
                onSave={saveLead}
                onCancel={closeLeadForm}
                saving={savingLead}
              />
            )}

            <RecordFilterBar
              entity="leads" searchLabel="Search leads" placeholder="Name, company, email, or source"
              filters={recordFilters.Leads} statuses={distinctValues(leads, lead => lead.status)} statusLabel="Status"
              matches={filteredLeads.length} total={leads.length} loading={loadingLeads}
              onChange={(key, value) => updateRecordFilter('Leads', key, value)}
              onClear={() => setRecordFilters(current => ({ ...current, Leads: { search: '', status: '' } }))}
            />

            {loadingLeads ? (
              <p>Loading leads...</p>
            ) : (
              <div className="leads-table-wrap">
                <table className="leads-table">
                  <thead>
                    <tr>
                      {['Lead Name', 'Company', 'Email', 'Source', 'Status', 'Actions'].map(column => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLeads.map(lead => (
                      <tr key={lead.id}>
                        <td>{lead.name}</td>
                        <td>{lead.company}</td>
                        <td>{lead.email}{lead.customerId && <small className="lead-origin">Customer #{lead.customerId}</small>}</td>
                        <td>{lead.source}</td>
                        <td>
                          <span className={`status status-${String(lead.status).toLowerCase().replaceAll(' ', '-')}`}>
                            {lead.status}
                          </span>
                        </td>
                        <td>
                          <div className="lead-actions">
                            <button
                              type="button"
                              onClick={() => openEditLeadForm(lead)}
                              disabled={savingLead || deletingLeadId !== null || String(lead.status).toLowerCase() === 'converted'}
                            >
                              Edit
                            </button>
                            {String(lead.status).toLowerCase() === 'qualified' && !lead.customerId && <button type="button" onClick={() => setConvertingLead(lead)} disabled={convertingLeadBusy}>Convert</button>}
                            {isAdmin && <button
                              type="button"
                              onClick={() => deleteLead(lead)}
                              disabled={savingLead || deletingLeadId !== null}
                            >
                              {deletingLeadId === lead.id ? 'Deleting...' : 'Delete'}
                            </button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {convertingLead && <LeadConversionForm key={convertingLead.id} lead={convertingLead} customers={customers} saving={convertingLeadBusy} onCancel={() => setConvertingLead(null)} onConvert={details => convertLead(convertingLead, details)} />}

          </section>
        )}

        {activePage === 'Customers' && (
          <section className="panel leads-panel">
            <div className="panel-heading">
              <div>
                <h2>Customer Directory</h2>
                <p>Manage customer accounts and contact details.</p>
              </div>
            </div>

            {customerError && <p role="alert">{customerError}</p>}

            {showCustomerForm && (
              <CustomerForm
                key={editingCustomer?.id ?? 'new-customer'}
                initialCustomer={editingCustomer}
                saving={savingCustomer}
                onCancel={() => {
                  setShowCustomerForm(false)
                  setEditingCustomer(null)
                }}
                onSave={saveCustomer}
              />
            )}

            <RecordFilterBar
              entity="customers" searchLabel="Search customers" placeholder="Name, company, email, phone, or industry"
              filters={recordFilters.Customers} statuses={distinctValues(customers, customer => customer.status)} statusLabel="Status"
              matches={filteredCustomers.length} total={customers.length} loading={loadingCustomers}
              archiveFilter={customerArchiveFilter} onArchiveChange={setCustomerArchiveFilter}
              onChange={(key, value) => updateRecordFilter('Customers', key, value)}
              onClear={() => {
                setRecordFilters(current => ({ ...current, Customers: { search: '', status: '' } }))
                setCustomerArchiveFilter('all')
              }}
            />

            {loadingCustomers ? (
              <p>Loading customers...</p>
            ) : (
              <div className="leads-table-wrap">
                <table className="leads-table">
                  <thead>
                    <tr>
                      {['Name', 'Company', 'Email', 'Phone', 'Industry', 'Status', 'Actions'].map(column => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.map(customer => (
                      <tr key={customer.id}>
                        <td>{customer.name}</td>
                        <td>{customer.company}</td>
                        <td>{customer.email}</td>
                        <td>{customer.phone}</td>
                        <td>{customer.industry}</td>
                        <td>{customer.status}{customer.isArchived && <span className="status status-archived customer-archive-badge">Archived</span>}</td>
                        <td>
                          <div className="lead-actions">
                            <button
                              type="button"
                              disabled={savingCustomer}
                              onClick={() => {
                                setEditingCustomer(customer)
                                setCustomerError('')
                                setShowCustomerForm(true)
                              }}
                            >
                              Edit
                            </button>
                            {isAdmin && !customer.isArchived && <button
                              type="button"
                              disabled={savingCustomer}
                              onClick={() => archiveCustomer(customer)}
                            >
                              Archive
                            </button>}
                            {isAdmin && customer.isArchived && <button type="button" disabled={savingCustomer} onClick={() => restoreCustomer(customer)}>Restore</button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </section>
        )}

        {activePage === 'Products' && (
          <section className="panel leads-panel">
            <div className="panel-heading">
              <div>
                <h2>Product Catalogue</h2>
                <p>Manage products and services available for sales quotes.</p>
              </div>
            </div>

            {productError && <p role="alert">{productError}</p>}

            {showProductForm && (
              <ProductForm
                key={editingProduct?.id ?? 'new-product'}
                initialProduct={editingProduct}
                saving={savingProduct}
                onCancel={() => {
                  setShowProductForm(false)
                  setEditingProduct(null)
                }}
                onSave={saveProduct}
              />
            )}

            <RecordFilterBar
              entity="products" searchLabel="Search products" placeholder="Product, SKU, or category"
              filters={recordFilters.Products} statuses={distinctValues(products, product => product.status)} statusLabel="Status"
              matches={filteredProducts.length} total={products.length} loading={loadingProducts}
              onChange={(key, value) => updateRecordFilter('Products', key, value)}
              onClear={() => setRecordFilters(current => ({ ...current, Products: { search: '', status: '' } }))}
            />

            {loadingProducts ? (
              <p>Loading products...</p>
            ) : (
              <div className="leads-table-wrap">
                <table className="leads-table">
                  <thead>
                    <tr>
                      {['Product', 'SKU', 'Category', 'Unit Price', 'Stock', 'Status', 'Actions'].map(column => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map(product => (
                      <tr key={product.id}>
                        <td>{product.name}</td>
                        <td>{product.sku}</td>
                        <td>{product.category}</td>
                        <td>{money(product.price)}</td>
                        <td>{product.stock}</td>
                        <td>{product.status}</td>
                        <td>
                          <div className="lead-actions">
                            <button
                              type="button"
                              disabled={savingProduct}
                              onClick={() => {
                                setEditingProduct(product)
                                setProductError('')
                                setShowProductForm(true)
                              }}
                            >
                              Edit
                            </button>
                            {isAdmin && <button
                              type="button"
                              disabled={savingProduct}
                              onClick={() => deleteProduct(product)}
                            >
                              Delete
                            </button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </section>
        )}

        {activePage === 'Opportunities' && (

          <section className="panel leads-panel">
            <div className="panel-heading">
              <div>
                <h2>Sales Opportunities</h2>
                <p>Track deals, customers, and expected close dates.</p>
              </div>
            </div>

            {opportunityError && <p role="alert">{opportunityError}</p>}

            {showOpportunityForm && (
              <OpportunityForm
                key={editingOpportunity?.id ?? 'new-opportunity'}
                initialOpportunity={editingOpportunity}
                customers={customers.filter(customer => !customer.isArchived || customer.id === editingOpportunity?.customerId)}
                leads={leads.filter(lead => String(lead.status).toLowerCase() === 'converted')}
                selectedLeadId={selectedJourneyLead?.id}
                saving={savingOpportunity}
                onCancel={() => {
                  setShowOpportunityForm(false)
                  setEditingOpportunity(null)
                }}
                onSave={saveOpportunity}
              />
            )}

            <RecordFilterBar
              entity="opportunities" searchLabel="Search opportunities" placeholder="Opportunity or customer"
              filters={recordFilters.Opportunities} statuses={distinctValues(opportunities, opportunity => opportunity.stage)} statusLabel="Stage"
              matches={filteredOpportunities.length} total={opportunities.length} loading={loadingOpportunities}
              onChange={(key, value) => updateRecordFilter('Opportunities', key, value)}
              onClear={() => setRecordFilters(current => ({ ...current, Opportunities: { search: '', status: '' } }))}
            />

            {loadingOpportunities ? (
              <p>Loading opportunities...</p>
            ) : (
              <div className="leads-table-wrap">
                <table className="leads-table">
                  <thead>
                    <tr>
                      {['Opportunity', 'Customer', 'Originating Lead', 'Value', 'Stage', 'Expected Close', 'Actions'].map(column => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOpportunities.map(opportunity => (
                      <tr key={opportunity.id}>
                        <td>{opportunity.name}</td>
                        <td>{opportunity.customer?.company || opportunity.customer?.name || customers.find(c => c.id === opportunity.customerId)?.company || 'Customer #' + opportunity.customerId}</td>
                        <td>{opportunity.leadId ? <button type="button" className="text-link" onClick={() => { setWorkflowSelectedIds(current => ({ ...current, lead: String(opportunity.leadId), opportunity: String(opportunity.id), quote: '', order: '' })); setActivePage('Leads') }}>{leads.find(lead => lead.id === opportunity.leadId)?.name || `Lead #${opportunity.leadId}`}</button> : 'Unknown origin'}</td>
                        <td>{money(opportunity.value)}</td>
                        <td>{opportunity.stage}</td>
                        <td>{opportunity.expectedCloseDate ? new Date(opportunity.expectedCloseDate).toLocaleDateString() : '—'}</td>
                        <td>
                          <div className="lead-actions">
                            <button
                              type="button"
                              disabled={savingOpportunity}
                              onClick={() => {
                                setEditingOpportunity(opportunity)
                                setOpportunityError('')
                                setShowOpportunityForm(true)
                              }}
                            >
                              Edit
                            </button>
                            {isAdmin && <button
                              type="button"
                              disabled={savingOpportunity}
                              onClick={() => deleteOpportunity(opportunity)}
                            >
                              Delete
                            </button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </section>
        )}

        {activePage === 'Quotes' && (
          <section className="panel leads-panel">
            <div className="panel-heading">
              <div>
                <h2>Quotes & Proposals</h2>
                <p>Prepare and manage quotes linked to sales opportunities.</p>
              </div>
            </div>

            {quoteError && <p role="alert">{quoteError}</p>}

            {showQuoteForm && (
              <QuoteForm
                key={editingQuote?.id ?? 'new-quote'}
                initialQuote={editingQuote}
                canApprove={isAdmin}
                opportunities={opportunities.filter(opportunity => !opportunity.customer?.isArchived || opportunity.id === editingQuote?.opportunityId)}
                defaultOpportunityId={selectedJourneyOpportunity?.id}
                saving={savingQuote}
                onCancel={() => {
                  setShowQuoteForm(false)
                  setEditingQuote(null)
                }}
                onSave={saveQuote}
              />
            )}

            <RecordFilterBar
              entity="quotes" searchLabel="Search quotes" placeholder="Quote number, opportunity, or customer"
              filters={recordFilters.Quotes} statuses={distinctValues(quotes, quote => quote.status)} statusLabel="Status"
              matches={filteredQuotes.length} total={quotes.length} loading={loadingQuotes}
              onChange={(key, value) => updateRecordFilter('Quotes', key, value)}
              onClear={() => setRecordFilters(current => ({ ...current, Quotes: { search: '', status: '' } }))}
            />

            {loadingQuotes ? (
              <p>Loading quotes...</p>
            ) : (
              <div className="leads-table-wrap">
                <table className="leads-table">
                  <thead>
                    <tr>
                      {['Quote Number', 'Opportunity', 'Customer', 'Amount', 'Status', 'Valid Until', 'Actions'].map(column => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredQuotes.map(quote => (
                      <tr key={quote.id}>
                        <td>{quote.quoteNumber}</td>
                        <td>{quote.opportunity?.name || opportunities.find(o => o.id === quote.opportunityId)?.name || `Opportunity #${quote.opportunityId}`}</td>
                        <td>{quote.opportunity?.customer?.company || quote.opportunity?.customer?.name || '—'}</td>
                        <td>{money(quote.amount)}</td>
                        <td>{quote.status}</td>
                        <td>{quote.validUntil ? new Date(quote.validUntil).toLocaleDateString() : '—'}</td>
                        <td>
                          <div className="lead-actions">
                            <button
                              type="button"
                              disabled={savingQuote}
                              onClick={() => {
                                setEditingQuote(quote)
                                setQuoteError('')
                                setShowQuoteForm(true)
                              }}
                            >
                              Edit
                            </button>
                            {isAdmin && <button
                              type="button"
                              disabled={savingQuote}
                              onClick={() => deleteQuote(quote)}
                            >
                              Delete
                            </button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </section>
        )}

        {activePage === 'Orders' && (
          <section className="panel leads-panel">
            <div className="panel-heading">
              <div>
                <h2>Sales Orders</h2>
                <p>Track orders created from approved quotes.</p>
              </div>
            </div>

            {orderError && <p className="error-message">{orderError}</p>}

            <RecordFilterBar
              entity="orders" searchLabel="Search orders" placeholder="Order, quote, or customer"
              filters={recordFilters.Orders} statuses={distinctValues(orders, order => order.status)} statusLabel="Status"
              matches={filteredOrders.length} total={orders.length} loading={loadingOrders}
              onChange={(key, value) => updateRecordFilter('Orders', key, value)}
              onClear={() => setRecordFilters(current => ({ ...current, Orders: { search: '', status: '' } }))}
            />

            {showOrderForm && (

              <OrderForm
                key={editingOrder?.id ?? 'new-order'}
                approvedQuotes={quotes.filter(
                  quote =>
                    quote.status?.toLowerCase() === 'approved' &&
                    (!quote.opportunity?.customer?.isArchived || Number(quote.id) === Number(editingOrder?.quoteId)) &&
                    (
                      !orders.some(order => order.quoteId === quote.id) ||
                      Number(quote.id) === Number(editingOrder?.quoteId) ||
                      Number(quote.id) === Number(editingOrder?.quote?.id)
                    )
                )}
                initialOrder={editingOrder}
                preferredQuoteId={selectedJourneyQuote?.id}
                onSave={saveOrder}
                onCancel={() => {
                  setShowOrderForm(false)
                  setEditingOrder(null)
                }}
                saving={savingOrder}
              />

            )}

            <OrdersTable
              orders={filteredOrders}
              onTraceLead={leadId => { setWorkflowSelectedIds(current => ({ ...current, lead: String(leadId), opportunity: '', quote: '', order: '' })); setActivePage('Leads') }}
              onEdit={order => {
                setEditingOrder(order)
                setShowOrderForm(true)
              }}
              onDelete={deleteOrder}
              isAdmin={isAdmin}
            />

          </section>
        )}

        {activePage === 'AI Assistant' && (
          <section className="panel ai-assistant-page">
            <div className="panel-heading">
              <div>
                <h2>Sales Insights Assistant</h2>
                <p>Ask questions about your current sales records.</p>
              </div>
            </div>

            <form
              onSubmit={e => {
                e.preventDefault()
                answerSalesQuestion()
              }}
              style={{ display: 'flex', gap: '12px', margin: '24px 0' }}
            >
              <input
                value={assistantQuestion}
                onChange={e => setAssistantQuestion(e.target.value)}
                placeholder="e.g. How many pending quotes do we have?"
                maxLength={1000}
                aria-label="Ask a sales question"
                disabled={assistantLoading}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '14px',
                  border: '1px solid #dce2ed',
                  borderRadius: '10px',
                }}
              />
              <button type="submit" className="primary-button" disabled={assistantLoading}>
                {assistantLoading ? 'Thinking…' : 'Ask'}
              </button>
            </form>
            {assistantError && <p className="error-message" role="alert">{assistantError}</p>}
            {assistantLoading && <p role="status">Preparing a read-only sales summary and contacting the assistant…</p>}

            <h3>Try asking</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', margin: '14px 0 24px' }}>
              {[
                'How many leads do we have?',
                'What is our pipeline value?',
                'How many pending quotes?',
                'How many orders do we have?',
                'How many customers are registered?',
              ].map(question => (
                <button
                  key={question}
                  type="button"
                  onClick={() => {
                    setAssistantQuestion(question)
                    setAssistantAnswer('')
                    setAssistantAnswerSource('gemini')
                    setAssistantError('')
                  }}
                  style={{
                    padding: '10px 14px',
                    border: '1px solid #dce2ed',
                    borderRadius: '9px',
                    background: '#f7f9ff',
                    cursor: 'pointer',
                  }}
                >
                  {question}
                </button>
              ))}
            </div>

            {assistantAnswer && (
              <div
                style={{
                  padding: '18px',
                  background: '#f4f7ff',
                  borderRadius: '10px',
                  borderLeft: '4px solid #4361ee',
                }}
              >
                <strong>{assistantAnswerSource === 'local' ? 'Sales Assistant · quick reply' : 'Sales Assistant'}</strong>
                <p>{assistantAnswer}</p>
              </div>
            )}

            <p style={{ color: '#7b8498', fontSize: '12px', marginTop: '20px' }}>
              Answers use aggregate sales metrics. The assistant cannot change records or approve transactions.
            </p>
          </section>
        )}

        {activePage === 'User Management' && isAdmin && (
          <section className="panel user-management-panel">
            <div className="panel-heading">
              <div>
                <h2>User Management</h2>
                <p>Create an account for a new Sales Rep. The server assigns the role.</p>
              </div>
            </div>
            <div className="user-management-card">
              <div className="user-management-icon" aria-hidden="true">+</div>
              <div>
                <h3>Create a Sales Rep account</h3>
                <p>Set the employee’s email and initial password. Their role will be Sales Rep.</p>
              </div>
              <button className="primary-button" type="button" onClick={() => {
                setUserManagementError('')
                setUserManagementSuccess('')
                setCreatedSalesRepEmail('')
                setActivePage('Create Account')
              }}>Create Account</button>
            </div>
          </section>
        )}

        {activePage === 'Create Account' && isAdmin && (
          <section className="panel user-management-panel">
            <div className="panel-heading">
              <div>
                <h2>Create Account</h2>
                <p>Add a Sales Rep to your team using their email and an initial password.</p>
              </div>
            </div>
            {userManagementError && <p className="error-message" role="alert">{userManagementError}</p>}
            {userManagementSuccess && <p className="success-message" role="status">{userManagementSuccess}</p>}
            {createdSalesRepEmail ? (
              <div className="account-created-card" role="status">
                <span className="account-created-check" aria-hidden="true">✓</span>
                <h3>Account created</h3>
                <p><strong>{createdSalesRepEmail}</strong> can now sign in as a Sales Rep.</p>
                <div className="account-created-actions">
                  <button type="button" className="secondary-button" onClick={() => setActivePage('User Management')}>Return to User Management</button>
                  <button type="button" className="primary-button" onClick={() => {
                    setCreatedSalesRepEmail('')
                    setUserManagementSuccess('')
                    setUserManagementError('')
                  }}>Create another account</button>
                </div>
              </div>
            ) : <form className="lead-form user-management-form" onSubmit={createSalesRep}>
              <label>
                Email address
                <input name="email" type="email" autoComplete="off" maxLength="256" required disabled={creatingSalesRep} />
              </label>
              <label>
                Initial password
                <input name="password" type="password" autoComplete="new-password" minLength="12" maxLength="128" required disabled={creatingSalesRep} />
              </label>
              <label>
                Confirm initial password
                <input name="confirmPassword" type="password" autoComplete="new-password" minLength="12" maxLength="128" required disabled={creatingSalesRep} />
              </label>
              <p className="password-policy-hint">At least 12 characters with uppercase and lowercase letters, a number, and a symbol.</p>
              <button className="primary-button" type="submit" disabled={creatingSalesRep}>
                {creatingSalesRep ? 'Creating account…' : 'Create Sales Rep'}
              </button>
            </form>}
          </section>
        )}


        <footer>SalesFlow · Sales Management System <span>Development preview</span></footer>
      </main>
      {assistantPopupOpen && (
        <section
          className="assistant-popup"
          id="sales-assistant-panel"
          role="dialog"
          aria-label="AI sales assistant"
          aria-modal="false"
        >
          <header className="assistant-popup-header">
            <div className="assistant-popup-title">
              <span className="assistant-popup-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false"><path d="M4 5.75A2.75 2.75 0 0 1 6.75 3h10.5A2.75 2.75 0 0 1 20 5.75v7.5A2.75 2.75 0 0 1 17.25 16H10l-4.5 4v-4.15A2.75 2.75 0 0 1 4 13.25z" /></svg>
              </span>
              <span><strong>Sales assistant</strong><small>Ask about your sales overview</small></span>
            </div>
            <div className="assistant-popup-actions">
              <button type="button" className="assistant-popup-clear" onClick={clearAssistantPopupConversation} disabled={!assistantMessages.length && !assistantPopupQuestion}>
                New chat
              </button>
              <button type="button" className="assistant-popup-close" onClick={closeAssistantPopup} aria-label="Close AI assistant">
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
            </div>
          </header>

          <div className="assistant-popup-messages" ref={assistantPopupMessagesRef} role="log" aria-live="polite" aria-relevant="additions text">
            {assistantMessages.length === 0 && (
              <div className="assistant-popup-empty">
                <strong>How can I help?</strong>
                <p>Ask about lead counts, quote statuses, opportunities, or order totals.</p>
              </div>
            )}
            {assistantMessages.map((message, index) => (
              <div className={`assistant-message assistant-message-${message.role}`} key={`${message.role}-${index}`}>
                <span>{message.role === 'user' ? 'You' : message.source === 'local' ? 'Sales assistant · quick reply' : 'Sales assistant'}</span>
                <p>{message.content}</p>
              </div>
            ))}
            {assistantPopupLoading && <div className="assistant-typing" role="status">Assistant is thinking…</div>}
          </div>

          {assistantPopupError && <p className="assistant-popup-error" role="alert">{assistantPopupError}</p>}
          <form className="assistant-popup-composer" onSubmit={sendPopupQuestion}>
            <label className="visually-hidden" htmlFor="assistant-popup-question">Message the sales assistant</label>
            <textarea
              id="assistant-popup-question"
              ref={assistantPopupInputRef}
              value={assistantPopupQuestion}
              onChange={event => {
                setAssistantPopupQuestion(event.target.value)
                if (assistantPopupError) setAssistantPopupError('')
              }}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  event.currentTarget.form.requestSubmit()
                }
              }}
              maxLength={1000}
              rows={2}
              placeholder="Write a question…"
              disabled={assistantPopupLoading}
            />
            <button type="submit" className="assistant-popup-send" aria-label="Send question" disabled={assistantPopupLoading || !assistantPopupQuestion.trim()}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12 20 4l-5.5 16-2.7-6.3L4 12Zm7.8 1.7L20 4" /></svg>
            </button>
          </form>
          <p className="assistant-popup-hint">Enter to send · Shift+Enter for a new line</p>
        </section>
      )}
      <button
        type="button"
        className={`assistant-launcher ${assistantPopupOpen ? 'is-open' : ''}`}
        ref={assistantPopupToggleRef}
        onClick={() => assistantPopupOpen ? closeAssistantPopup() : setAssistantPopupOpen(true)}
        aria-label={assistantPopupOpen ? 'Close AI sales assistant' : 'Open AI sales assistant'}
        aria-expanded={assistantPopupOpen}
        aria-controls="sales-assistant-panel"
        title={assistantPopupOpen ? 'Close AI assistant' : 'Ask the AI sales assistant'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.75A2.75 2.75 0 0 1 6.75 3h10.5A2.75 2.75 0 0 1 20 5.75v7.5A2.75 2.75 0 0 1 17.25 16H10l-4.5 4v-4.15A2.75 2.75 0 0 1 4 13.25z" /></svg>
        <span>Ask AI</span>
      </button>
    </div>
  )
}
function LeadForm({ initialLead, onSave, onCancel, saving }) {
  const [name, setName] = useState(initialLead?.name ?? '')
  const [company, setCompany] = useState(initialLead?.company ?? '')
  const [email, setEmail] = useState(initialLead?.email ?? '')
  const [source, setSource] = useState(initialLead?.source ?? 'Website')
  const [status, setStatus] = useState(initialLead?.status ?? 'New')

  function submit(e) {
    e.preventDefault()
    onSave({ name: name.trim(), company: company.trim(), email: email.trim(), source, status })
  }

  return (
    <form className="lead-form" onSubmit={submit}>
      <label>Full name
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Enter lead name" required />
      </label>
      <label>Company
        <input value={company} onChange={e => setCompany(e.target.value)} placeholder="Enter company" required />
      </label>
      <label>Email
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@company.com" required />
      </label>
      <label>Lead source
        <select value={source} onChange={e => setSource(e.target.value)}>
          <option>Website</option><option>Referral</option><option>Campaign</option><option>Cold Call</option>
        </select>
      </label>
      {initialLead && (
        <label>Lead status
          <select value={status} onChange={e => setStatus(e.target.value)}>
            <option>New</option><option>Contacted</option><option>Qualified</option><option>Disqualified</option>
          </select>
        </label>
      )}
      <button className="primary-button" type="submit" disabled={saving}>
        {saving ? 'Saving...' : initialLead ? 'Update Lead' : 'Save Lead'}
      </button>
      <button type="button" onClick={onCancel} disabled={saving}>Cancel</button>
    </form>
  )
}

function LeadConversionForm({ lead, customers, onConvert, onCancel, saving }) {
  const archivedMatches = customers.filter(customer => customer.isArchived &&
    String(customer.email || '').trim().toLowerCase() === String(lead.email || '').trim().toLowerCase() &&
    String(customer.company || '').trim().toLowerCase() === String(lead.company || '').trim().toLowerCase()
  )
  const exactMatches = customers.filter(customer => !customer.isArchived &&
    String(customer.email || '').trim().toLowerCase() === String(lead.email || '').trim().toLowerCase() &&
    String(customer.company || '').trim().toLowerCase() === String(lead.company || '').trim().toLowerCase()
  )
  const [customerId, setCustomerId] = useState('')
  const [name, setName] = useState(`${lead.company} opportunity`)
  const [value, setValue] = useState('')
  const [stage, setStage] = useState('Qualification')
  const [expectedCloseDate, setExpectedCloseDate] = useState('')

  function submit(event) {
    event.preventDefault()
    onConvert({
      opportunityName: name.trim(), value: Number(value), stage,
      expectedCloseDate: expectedCloseDate ? new Date(`${expectedCloseDate}T12:00:00Z`).toISOString() : null,
      customerId: customerId ? Number(customerId) : null,
    })
  }

  return <form className="lead-form conversion-form" onSubmit={submit}>
    <h3>Convert {lead.name}</h3>
    <p>This creates an Opportunity and links it to this Qualified Lead and its Customer.</p>
    {exactMatches.length > 1 && <label>Matching Customer (required)
      <select value={customerId} required onChange={event => setCustomerId(event.target.value)}>
        <option value="">Select exact email and company match</option>
        {exactMatches.map(customer => <option key={customer.id} value={customer.id}>{customer.name} — {customer.company} (#{customer.id})</option>)}
      </select>
    </label>}
    <label>Opportunity name<input value={name} maxLength={160} required onChange={event => setName(event.target.value)} /></label>
    <label>Estimated value<input type="number" min="0" step="0.01" required value={value} onChange={event => setValue(event.target.value)} /></label>
    <label>Stage<select value={stage} onChange={event => setStage(event.target.value)}><option>Qualification</option><option>Proposal</option><option>Negotiation</option><option>Won</option><option>Lost</option></select></label>
    <label>Expected close date<input type="date" value={expectedCloseDate} onChange={event => setExpectedCloseDate(event.target.value)} /></label>
    <div className="lead-actions"><button className="primary-button" type="submit" disabled={saving || (exactMatches.length > 1 && !customerId) || (archivedMatches.length > 0 && exactMatches.length === 0)}>{saving ? 'Converting…' : 'Convert Lead'}</button><button type="button" onClick={onCancel} disabled={saving}>Cancel</button></div>
    {exactMatches.length > 1 && <p>Multiple exact Customer matches were found. Select the intended account.</p>}
    {archivedMatches.length > 0 && exactMatches.length === 0 && <p role="status">An exact matching Customer is archived. Ask an Admin to restore it before converting this Lead.</p>}
  </form>
}

function CustomerForm({ initialCustomer, onSave, onCancel, saving }) {
  const [name, setName] = useState(initialCustomer?.name ?? '')
  const [company, setCompany] = useState(initialCustomer?.company ?? '')
  const [email, setEmail] = useState(initialCustomer?.email ?? '')
  const [phone, setPhone] = useState(initialCustomer?.phone ?? '')
  const [industry, setIndustry] = useState(initialCustomer?.industry ?? '')
  const [status, setStatus] = useState(initialCustomer?.status ?? 'Active')

  function submit(e) {
    e.preventDefault()

    onSave({
      name: name.trim(),
      company: company.trim(),
      email: email.trim(),
      phone: phone.trim(),
      industry: industry.trim(),
      status,
    })
  }

  return (
    <form className="lead-form" onSubmit={submit}>
      <label>
        Customer Name
        <input value={name} onChange={e => setName(e.target.value)} required />
      </label>

      <label>
        Company
        <input value={company} onChange={e => setCompany(e.target.value)} required />
      </label>

      <label>
        Email
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
      </label>

      <label>
        Phone
        <input value={phone} onChange={e => setPhone(e.target.value)} required />
      </label>

      <label>
        Industry
        <input value={industry} onChange={e => setIndustry(e.target.value)} required />
      </label>

      {initialCustomer && (
        <label>
          Status
          <select value={status} onChange={e => setStatus(e.target.value)}>
            <option>Active</option>
            <option>Inactive</option>
            <option>Prospect</option>
          </select>
        </label>
      )}

      <button className="primary-button" type="submit" disabled={saving}>
        {saving ? 'Saving...' : initialCustomer ? 'Update Customer' : 'Save Customer'}
      </button>

      <button type="button" onClick={onCancel} disabled={saving}>
        Cancel
      </button>
    </form>
  )
}


function ProductForm({ initialProduct, onSave, onCancel, saving }) {
  const [name, setName] = useState(initialProduct?.name ?? '')
  const [sku, setSku] = useState(initialProduct?.sku ?? '')
  const [category, setCategory] = useState(initialProduct?.category ?? 'Software')
  const [price, setPrice] = useState(initialProduct?.price ?? '')
  const [stock, setStock] = useState(initialProduct?.stock ?? 0)
  const [status, setStatus] = useState(initialProduct?.status ?? 'Active')

  function submit(e) {
    e.preventDefault()

    onSave({
      name: name.trim(),
      sku: sku.trim(),
      category: category.trim(),
      price: Number(price),
      stock: Number(stock),
      status,
    })
  }

  return (
    <form className="lead-form" onSubmit={submit}>
      <label>
        Product Name
        <input value={name} onChange={e => setName(e.target.value)} required />
      </label>

      <label>
        SKU
        <input value={sku} onChange={e => setSku(e.target.value)} required />
      </label>

      <label>
        Category
        <input value={category} onChange={e => setCategory(e.target.value)} required />
      </label>

      <label>
        Unit Price (₹)
        <input type="number" min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} required />
      </label>

      <label>
        Stock
        <input type="number" min="0" step="1" value={stock} onChange={e => setStock(e.target.value)} required />
      </label>

      <label>
        Status
        <select value={status} onChange={e => setStatus(e.target.value)}>
          <option>Active</option>
          <option>Inactive</option>
        </select>
      </label>

      <button className="primary-button" type="submit" disabled={saving}>
        {saving ? 'Saving...' : initialProduct ? 'Update Product' : 'Save Product'}
      </button>

      <button type="button" onClick={onCancel} disabled={saving}>
        Cancel
      </button>
    </form>
  )
}

function OpportunityForm({ initialOpportunity, customers, leads = [], selectedLeadId, onSave, onCancel, saving }) {
  const selectedLead = leads.find(lead => String(lead.id) === String(initialOpportunity?.leadId ?? selectedLeadId))
  const [name, setName] = useState(initialOpportunity?.name ?? '')
  const [customerId, setCustomerId] = useState(
    initialOpportunity?.customerId ?? initialOpportunity?.customer?.id ?? selectedLead?.customerId ?? customers[0]?.id ?? ''
  )
  const [value, setValue] = useState(initialOpportunity?.value ?? '')
  const [stage, setStage] = useState(initialOpportunity?.stage ?? 'Qualification')
  const [expectedCloseDate, setExpectedCloseDate] = useState(
    initialOpportunity?.expectedCloseDate?.slice(0, 10) ?? ''
  )
  const [leadId, setLeadId] = useState(initialOpportunity?.leadId ?? selectedLead?.id ?? '')

  function submit(e) {
    e.preventDefault()

    onSave({
      name: name.trim(),
      customerId: Number(customerId),
      leadId: leadId ? Number(leadId) : null,
      value: Number(value),
      stage,
      expectedCloseDate: expectedCloseDate
        ? new Date(`${expectedCloseDate}T12:00:00Z`).toISOString()
        : null,
    })
  }

  return (
    <form className="lead-form" onSubmit={submit}>
      <label>
        Opportunity Name
        <input value={name} onChange={e => setName(e.target.value)} required />
      </label>

      <label>
        Originating Lead (optional)
        <select value={leadId} onChange={e => setLeadId(e.target.value)}>
          <option value="">Unknown / not linked</option>
          {leads.map(lead => <option key={lead.id} value={lead.id}>{lead.name} — {lead.company}</option>)}
        </select>
      </label>

      <label>
        Customer
        <select
          value={customerId}
          onChange={e => setCustomerId(e.target.value)}
          required
        >
          <option value="">Select customer</option>
          {customers.map(customer => (
            <option key={customer.id} value={customer.id}>
              {customer.company || customer.name}
            </option>
          ))}
        </select>
      </label>

      <label>
        Estimated Value (₹)
        <input
          type="number"
          min="0"
          step="0.01"
          value={value}
          onChange={e => setValue(e.target.value)}
          required
        />
      </label>

      <label>
        Stage
        <select value={stage} onChange={e => setStage(e.target.value)}>
          <option>Qualification</option>
          <option>Proposal</option>
          <option>Negotiation</option>
          <option>Won</option>
          <option>Lost</option>
        </select>
      </label>

      <label>
        Expected Close Date
        <input
          type="date"
          value={expectedCloseDate}
          onChange={e => setExpectedCloseDate(e.target.value)}
        />
      </label>

      <button
        className="primary-button"
        type="submit"
        disabled={saving || customers.length === 0}
      >
        {saving ? 'Saving...' : initialOpportunity ? 'Update Opportunity' : 'Save Opportunity'}
      </button>

      <button type="button" onClick={onCancel} disabled={saving}>
        Cancel
      </button>

      {customers.length === 0 && (
        <p>Add a customer before creating an opportunity.</p>
      )}
    </form>
  )
}


function QuoteForm({ initialQuote, opportunities, defaultOpportunityId, onSave, onCancel, saving, canApprove }) {
  const [quoteNumber, setQuoteNumber] = useState(initialQuote?.quoteNumber ?? '')
  const [opportunityId, setOpportunityId] = useState(
    initialQuote?.opportunityId ?? initialQuote?.opportunity?.id ?? defaultOpportunityId ?? opportunities[0]?.id ?? ''
  )
  const [amount, setAmount] = useState(initialQuote?.amount ?? '')
  const [status, setStatus] = useState(initialQuote?.status ?? 'Draft')
  const [validUntil, setValidUntil] = useState(
    initialQuote?.validUntil?.slice(0, 10) ?? ''
  )

  function submit(e) {
    e.preventDefault()

    onSave({
      quoteNumber: quoteNumber.trim(),
      opportunityId: Number(opportunityId),
      amount: Number(amount),
      status,
      validUntil: validUntil
        ? new Date(`${validUntil}T12:00:00Z`).toISOString()
        : null,
    })
  }

  return (
    <form className="lead-form" onSubmit={submit}>
      <label>
        Quote Number
        <input
          value={quoteNumber}
          onChange={e => setQuoteNumber(e.target.value)}
          placeholder="e.g. QT-1001"
          required
        />
      </label>

      <label>
        Opportunity
        <select
          value={opportunityId}
          onChange={e => setOpportunityId(e.target.value)}
          required
        >
          <option value="">Select opportunity</option>
          {opportunities.map(opportunity => (
            <option key={opportunity.id} value={opportunity.id}>
              {opportunity.name}
            </option>
          ))}
        </select>
      </label>

      <label>
        Quote Amount (₹)
        <input
          type="number"
          min="0"
          step="0.01"
          value={amount}
          onChange={e => setAmount(e.target.value)}
          required
        />
      </label>

      <label>
        Status
        <select value={status} disabled={!canApprove} onChange={e => setStatus(e.target.value)}>
          <option>Draft</option>
          <option>Pending</option>
          <option>Approved</option>
          <option>Rejected</option>
        </select>
      </label>

      <label>
        Valid Until
        <input
          type="date"
          value={validUntil}
          onChange={e => setValidUntil(e.target.value)}
        />
      </label>

      <button
        className="primary-button"
        type="submit"
        disabled={saving || opportunities.length === 0}
      >
        {saving ? 'Saving...' : initialQuote ? 'Update Quote' : 'Save Quote'}
      </button>

      <button type="button" onClick={onCancel} disabled={saving}>
        Cancel
      </button>

      {opportunities.length === 0 && (
        <p>Create an opportunity before creating a quote.</p>
      )}
    </form>
  )
}




function OrderForm({
  approvedQuotes,
  initialOrder,
  preferredQuoteId,
  onSave,
  onCancel,
  saving
}) {
  const [quoteId, setQuoteId] = useState(
    initialOrder?.quoteId ??
    initialOrder?.quote?.id ??
    approvedQuotes.find(quote => String(quote.id) === String(preferredQuoteId))?.id ??
    approvedQuotes[0]?.id ??
    ''
  )

  const [status, setStatus] = useState(
    initialOrder?.status ?? 'Pending'
  )

  const [deliveryDate, setDeliveryDate] = useState(
    initialOrder?.deliveryDate?.slice(0, 10) ?? ''
  )
  const allowedNextStatuses = {
    Pending: ['Pending', 'Confirmed', 'Cancelled'],
    Confirmed: ['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
    Processing: ['Processing', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'],
    Shipped: ['Shipped', 'Confirmed', 'Processing', 'Delivered', 'Cancelled'],
    Delivered: ['Delivered', 'Confirmed', 'Processing', 'Shipped', 'Cancelled'],
    Cancelled: ['Cancelled'],
  }
  const statusChoices = initialOrder
    ? [initialOrder.status, ...(allowedNextStatuses[initialOrder.status] || [])]
    : []

  function submit(e) {
    e.preventDefault()

    onSave({
      quoteId: Number(quoteId),
      status,
      deliveryDate: deliveryDate
        ? new Date(`${deliveryDate}T12:00:00Z`).toISOString()
        : null,
    })
  }

  return (
    <form className="lead-form" onSubmit={submit}>
      <label>
        Approved Quote
        <select
          value={quoteId}
          onChange={e => setQuoteId(e.target.value)}
          required
        >
          <option value="">Select approved quote</option>
          {approvedQuotes.map(quote => (
            <option key={quote.id} value={quote.id}>
              {quote.quoteNumber} — ₹
              {Number(quote.amount).toLocaleString('en-IN')}
            </option>
          ))}
        </select>
      </label>

      {initialOrder ? <label>
        Order status transition
        <select value={status} onChange={e => setStatus(e.target.value)}>
          {statusChoices.map(value => <option key={value}>{value}</option>)}
        </select>
      </label> : <p className="order-status-note">New orders are saved as Pending. Confirm the order as a separate step.</p>}

      <label>
        Expected Delivery Date
        <input
          type="date"
          value={deliveryDate}
          onChange={e => setDeliveryDate(e.target.value)}
        />
      </label>

      <button
        className="primary-button"
        type="submit"
        disabled={saving || approvedQuotes.length === 0}
      >
        {saving
          ? 'Saving...'
          : initialOrder
            ? 'Update Order'
            : 'Create Order'}
      </button>

      <button
        type="button"
        onClick={onCancel}
        disabled={saving}
      >
        Cancel
      </button>

      {approvedQuotes.length === 0 && (
        <p>Approve a quote before creating an order.</p>
      )}
    </form>
  )
}

function RecordFilterBar({ entity, searchLabel, placeholder, filters, statuses, statusLabel, matches, total, loading, onChange, onClear, archiveFilter, onArchiveChange }) {
  const hasFilters = Boolean(filters.search || filters.status || (archiveFilter && archiveFilter !== 'all'))
  return (
    <div className="record-filters" role="search" aria-label={`Filter ${entity}`}>
      <label className="record-search">
        <span>{searchLabel}</span>
        <input type="search" value={filters.search} placeholder={placeholder} onChange={event => onChange('search', event.target.value)} />
      </label>
      <label className="record-status-filter">
        <span>{statusLabel}</span>
        <select value={filters.status} onChange={event => onChange('status', event.target.value)}>
          <option value="">All {statusLabel.toLowerCase()} values</option>
          {statuses.map(status => <option value={status} key={status}>{status}</option>)}
        </select>
      </label>
      {archiveFilter !== undefined && <label className="record-status-filter">
        <span>Customer archive</span>
        <select value={archiveFilter} onChange={event => onArchiveChange(event.target.value)}>
          <option value="all">All customers</option>
          <option value="active">Unarchived customers</option>
          <option value="archived">Archived customers</option>
        </select>
      </label>}
      <button type="button" className="filter-clear" onClick={onClear} disabled={!hasFilters}>Clear filters</button>
      <span className="filter-count" aria-live="polite">{loading ? `Loading ${entity}…` : `${matches} of ${total} ${entity}`}</span>
      {!loading && matches === 0 && <p className="filter-empty">{total === 0 ? `No ${entity} are available yet.` : `No ${entity} match these filters.`}</p>}
    </div>
  )
}

function OrdersTable({ orders, onEdit, onDelete, onTraceLead, isAdmin }) {
  return (
    <div className="leads-table-wrap">
      <table className="leads-table">
        <thead>
          <tr>
            <th>Order Number</th>
            <th>Customer</th>
            <th>Order Date</th>
            <th>Amount</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {orders.map(order => (
            <tr key={order.id}>
              <td>{order.orderNumber}</td>
              <td>
                {order.quote?.opportunity?.customer?.name ?? 'N/A'}
                <small className="lead-origin">Quote {order.quote?.quoteNumber || `#${order.quoteId}`} · {order.quote?.opportunity?.name || `Opportunity #${order.quote?.opportunityId ?? ''}`}</small>
                {order.quote?.opportunity?.leadId ? <button type="button" className="text-link" onClick={() => onTraceLead(order.quote.opportunity.leadId)}>Trace to {order.quote.opportunity.lead?.name || `Lead #${order.quote.opportunity.leadId}`}</button> : <small className="lead-origin">Originating Lead unknown</small>}
              </td>
              <td>
                {order.createdAt
                  ? new Date(order.createdAt).toLocaleDateString()
                  : 'N/A'}
              </td>
              <td>{money(order.totalAmount)}</td>
              <td>
                <span
                  className={`status status-${String(order.status)
                    .toLowerCase()
                    .replaceAll(' ', '-')}`}
                >
                  {order.status}
                </span>
              </td>
              <td>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => onEdit(order)}
                >
                  Edit
                </button>
                {isAdmin && <button
                  type="button"
                  className="secondary-button"
                  onClick={() => onDelete(order)}
                >
                  Delete
                </button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {orders.length === 0 && <p>No orders found.</p>}
    </div>
  )
}

export default App
