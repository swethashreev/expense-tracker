import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  CreditCard,
  DollarSign,
  Download,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Sun,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { isSupabaseConfigured, supabase } from "./lib/supabase.js";

const CATEGORIES = [
  "Food",
  "Transportation",
  "Shopping",
  "Education",
  "Entertainment",
  "Healthcare",
  "Bills",
  "Travel",
  "Other",
];
const METHODS = ["Card", "Cash", "Bank transfer", "Digital wallet", "Other"];
const COLORS = ["#6c63ff", "#24b47e", "#ff9f43", "#f25f5c", "#36a3eb", "#ad70d6", "#e7b73c", "#19a7a0", "#8b96a8"];
const NAV_ITEMS = [
  { id: "Overview", label: "Overview", icon: LayoutDashboard },
  { id: "Transactions", label: "Transactions", icon: ArrowLeftRight },
  { id: "Budgets", label: "Budgets", icon: Target },
  { id: "Analytics", label: "Analytics", icon: BarChart3 },
];

const money = (value, compact = false) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : 2,
  }).format(Number(value || 0));

const todayString = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const monthKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;

const dateLabel = (value, options = { month: "short", day: "numeric", year: "numeric" }) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-US", options);

const categoryIcon = (category) => {
  const icons = {
    Food: "🍽️",
    Transportation: "🚇",
    Shopping: "🛍️",
    Education: "📚",
    Entertainment: "🎬",
    Healthcare: "💊",
    Bills: "⚡",
    Travel: "✈️",
    Other: "✳️",
  };
  return icons[category] || "✳️";
};

const emptyTransaction = () => ({
  title: "",
  amount: "",
  type: "expense",
  category: "Food",
  transaction_date: todayString(),
  payment_method: "Card",
  description: "",
});

function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [page, setPage] = useState("Overview");
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState("");
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("moneta-theme") === "dark");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [transactionModal, setTransactionModal] = useState(null);
  const [transactionSaving, setTransactionSaving] = useState(false);
  const [transactionError, setTransactionError] = useState("");
  const [toast, setToast] = useState("");
  const [searchText, setSearchText] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [typeFilter, setTypeFilter] = useState("All types");
  const [budgetCategory, setBudgetCategory] = useState("Overall");
  const [budgetAmount, setBudgetAmount] = useState("");
  const [budgetSaving, setBudgetSaving] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [authSaving, setAuthSaving] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
    localStorage.setItem("moneta-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setDataError(error.message);
      setUser(data?.session?.user ?? null);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
      setDataError("");
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user || !supabase) {
      setTransactions([]);
      setBudgets([]);
      return;
    }
    let active = true;
    setDataLoading(true);
    setDataError("");
    Promise.all([
      supabase.from("transactions").select("*").order("transaction_date", { ascending: false }),
      supabase.from("budgets").select("*").order("category", { ascending: true }),
    ]).then(([transactionResult, budgetResult]) => {
      if (!active) return;
      const error = transactionResult.error || budgetResult.error;
      if (error) {
        setDataError(error.message);
      } else {
        setTransactions(transactionResult.data || []);
        setBudgets(budgetResult.data || []);
      }
      setDataLoading(false);
    });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const displayName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "there";

  const currentMonthTransactions = useMemo(
    () => transactions.filter((item) => item.transaction_date?.slice(0, 7) === monthKey().slice(0, 7)),
    [transactions],
  );
  const totals = useMemo(() => {
    const allIncome = transactions
      .filter((item) => item.type === "income")
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const allExpenses = transactions
      .filter((item) => item.type === "expense")
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const monthlyIncome = currentMonthTransactions
      .filter((item) => item.type === "income")
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const monthlyExpenses = currentMonthTransactions
      .filter((item) => item.type === "expense")
      .reduce((sum, item) => sum + Number(item.amount), 0);
    return {
      balance: allIncome - allExpenses,
      income: monthlyIncome,
      expenses: monthlyExpenses,
      savings: monthlyIncome - monthlyExpenses,
    };
  }, [transactions, currentMonthTransactions]);

  const monthBudgets = useMemo(
    () => budgets.filter((budget) => budget.month?.slice(0, 7) === monthKey().slice(0, 7)),
    [budgets],
  );

  const analytics = useMemo(() => {
    const monthItems = Array.from({ length: 6 }, (_item, index) => {
      const date = new Date();
      date.setDate(1);
      date.setMonth(date.getMonth() - (5 - index));
      const key = monthKey(date).slice(0, 7);
      const items = transactions.filter((transaction) => transaction.transaction_date?.slice(0, 7) === key);
      return {
        name: date.toLocaleDateString("en-US", { month: "short" }),
        income: items.filter((item) => item.type === "income").reduce((sum, item) => sum + Number(item.amount), 0),
        expenses: items.filter((item) => item.type === "expense").reduce((sum, item) => sum + Number(item.amount), 0),
      };
    });
    const categoryTotals = CATEGORIES.map((category) => ({
      name: category,
      value: currentMonthTransactions
        .filter((item) => item.type === "expense" && item.category === category)
        .reduce((sum, item) => sum + Number(item.amount), 0),
    })).filter((item) => item.value > 0);
    const today = new Date();
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - 6);
    const weekly = Array.from({ length: 7 }, (_item, index) => {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + index);
      const key = todayStringFor(date);
      const total = transactions
        .filter((item) => item.type === "expense" && item.transaction_date === key)
        .reduce((sum, item) => sum + Number(item.amount), 0);
      return { name: date.toLocaleDateString("en-US", { weekday: "short" }), expenses: total };
    });
    const monthIncome = monthItems[monthItems.length - 1]?.income || 0;
    const monthExpenses = monthItems[monthItems.length - 1]?.expenses || 0;
    return {
      monthItems,
      categoryTotals,
      weekly,
      sixMonthIncome: monthItems.reduce((sum, item) => sum + item.income, 0),
      sixMonthExpenses: monthItems.reduce((sum, item) => sum + item.expenses, 0),
      savingsRate: monthIncome > 0 ? Math.max(0, ((monthIncome - monthExpenses) / monthIncome) * 100) : 0,
    };
  }, [transactions, currentMonthTransactions]);

  const filteredTransactions = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    return transactions.filter((item) => {
      const matchesSearch =
        !query ||
        item.title?.toLowerCase().includes(query) ||
        item.description?.toLowerCase().includes(query) ||
        item.category?.toLowerCase().includes(query);
      const matchesCategory = categoryFilter === "All categories" || item.category === categoryFilter;
      const matchesType = typeFilter === "All types" || item.type === typeFilter.toLowerCase();
      return matchesSearch && matchesCategory && matchesType;
    });
  }, [transactions, searchText, categoryFilter, typeFilter]);

  const showToast = (message) => setToast(message);

  const changePage = (nextPage) => {
    setPage(nextPage);
    setMobileNavOpen(false);
  };

  const handleAuth = async (event) => {
    event.preventDefault();
    setAuthError("");
    setAuthNotice("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    setAuthSaving(true);
    try {
      if (authMode === "signup") {
        const fullName = String(form.get("fullName") || "").trim();
        const confirmPassword = String(form.get("confirmPassword") || "");
        if (password !== confirmPassword) throw new Error("Passwords do not match.");
        if (password.length < 6) throw new Error("Use a password with at least 6 characters.");
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });
        if (error) throw error;
        if (!data.session) {
          setAuthNotice("Account created. Check your email to confirm your address, then sign in.");
          setAuthMode("login");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      setAuthError(error.message || "Authentication failed. Please try again.");
    } finally {
      setAuthSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    const email = window.prompt("Enter your account email address:");
    if (!email?.trim()) return;
    setAuthError("");
    setAuthNotice("");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    });
    if (error) setAuthError(error.message);
    else setAuthNotice("Password reset link sent. Check your inbox.");
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setDataError(error.message);
    else {
      setTransactions([]);
      setBudgets([]);
      setPage("Overview");
    }
  };

  const saveTransaction = async (event) => {
    event.preventDefault();
    setTransactionError("");
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("amount"));
    if (!Number.isFinite(amount) || amount <= 0) {
      setTransactionError("Enter an amount greater than zero.");
      return;
    }
    const payload = {
      title: String(form.get("title") || "").trim(),
      amount,
      type: String(form.get("type")),
      category: String(form.get("category")),
      transaction_date: String(form.get("transaction_date")),
      payment_method: String(form.get("payment_method")),
      description: String(form.get("description") || "").trim(),
    };
    setTransactionSaving(true);
    const request = transactionModal?.id
      ? supabase.from("transactions").update(payload).eq("id", transactionModal.id).select().single()
      : supabase.from("transactions").insert({ ...payload, user_id: user.id }).select().single();
    const { data, error } = await request;
    if (error) {
      setTransactionError(error.message);
      setTransactionSaving(false);
      return;
    }
    setTransactions((current) => {
      const next = transactionModal?.id
        ? current.map((item) => (item.id === data.id ? data : item))
        : [data, ...current];
      return next.sort((a, b) => b.transaction_date.localeCompare(a.transaction_date));
    });
    setTransactionSaving(false);
    setTransactionModal(null);
    showToast(transactionModal?.id ? "Transaction updated" : "Transaction added");
  };

  const deleteTransaction = async (transaction) => {
    if (!window.confirm(`Delete "${transaction.title}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("transactions").delete().eq("id", transaction.id);
    if (error) {
      setDataError(error.message);
      return;
    }
    setTransactions((current) => current.filter((item) => item.id !== transaction.id));
    showToast("Transaction deleted");
  };

  const saveBudget = async (event) => {
    event.preventDefault();
    const amount = Number(budgetAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setDataError("Budget amounts must be greater than zero.");
      return;
    }
    setBudgetSaving(true);
    setDataError("");
    const { data, error } = await supabase
      .from("budgets")
      .upsert(
        {
          user_id: user.id,
          month: monthKey(),
          category: budgetCategory,
          amount,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,month,category" },
      )
      .select()
      .single();
    setBudgetSaving(false);
    if (error) {
      setDataError(error.message);
      return;
    }
    setBudgets((current) => [...current.filter((item) => item.id !== data.id && !(item.category === data.category && item.month === data.month)), data]);
    setBudgetAmount("");
    showToast("Budget saved");
  };

  const removeBudget = async (budget) => {
    const { error } = await supabase.from("budgets").delete().eq("id", budget.id);
    if (error) {
      setDataError(error.message);
      return;
    }
    setBudgets((current) => current.filter((item) => item.id !== budget.id));
    showToast("Budget removed");
  };

  const exportCsv = () => {
    const rows = [
      ["Title", "Amount", "Type", "Category", "Date", "Payment method", "Description"],
      ...filteredTransactions.map((item) => [
        item.title,
        item.amount,
        item.type,
        item.category,
        item.transaction_date,
        item.payment_method,
        item.description || "",
      ]),
    ];
    const csv = rows.map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "moneta-transactions.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isSupabaseConfigured) return <SetupScreen />;
  if (authLoading) return <div className="screen-loader"><div className="loader" />Loading your account…</div>;
  if (!user) {
    return (
      <AuthScreen
        mode={authMode}
        setMode={(mode) => {
          setAuthMode(mode);
          setAuthError("");
          setAuthNotice("");
        }}
        onSubmit={handleAuth}
        onForgot={handlePasswordReset}
        loading={authSaving}
        error={authError}
        notice={authNotice}
      />
    );
  }

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="nav-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><Wallet size={19} /></div><span>moneta</span></div>
        <div className="side-label">MENU</div>
        <nav className="side-nav" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item ${page === id ? "active" : ""}`} onClick={() => changePage(id)}>
              <Icon size={18} strokeWidth={1.9} /><span>{label}</span>
              {id === "Transactions" && transactions.length > 0 && <span className="nav-count">{transactions.length > 99 ? "99+" : transactions.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="side-label">PREFERENCES</div>
          <button className="nav-item" onClick={() => setDarkMode(!darkMode)}>
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}<span>{darkMode ? "Light mode" : "Dark mode"}</span>
            <span className={`theme-switch ${darkMode ? "switch-on" : ""}`}><span /></span>
          </button>
          <button className="nav-item" onClick={() => setDataError("Your data is private to your account and protected by Supabase row-level security.")}>
            <CircleHelp size={18} /><span>Help & security</span>
          </button>
          <div className="profile-card">
            <div className="avatar">{displayName.slice(0, 1).toUpperCase()}</div>
            <div className="profile-copy"><strong>{displayName}</strong><span>Personal account</span></div>
            <button className="icon-button profile-menu" title="Sign out" onClick={handleSignOut}><LogOut size={17} /></button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button menu-button" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{page}</strong></div>
          <div className="topbar-actions">
            <span className="top-date"><CalendarDays size={15} />{new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => changePage("Budgets")}><Bell size={18} /><i /></button>
            <button className="top-avatar" title={user.email}>{displayName.slice(0, 1).toUpperCase()}</button>
          </div>
        </header>

        <div className="page-content">
          {dataError && <div className="alert alert-error"><span>{dataError}</span><button aria-label="Dismiss" onClick={() => setDataError("")}><X size={16} /></button></div>}
          {dataLoading && <div className="loading-strip"><span />Syncing your financial data…</div>}
          {page === "Overview" && (
            <Dashboard
              name={displayName}
              totals={totals}
              analytics={analytics}
              transactions={transactions}
              monthTransactions={currentMonthTransactions}
              monthBudgets={monthBudgets}
              loading={dataLoading}
              onAdd={() => { setTransactionError(""); setTransactionModal({ form: emptyTransaction() }); }}
              onEdit={(item) => { setTransactionError(""); setTransactionModal({ id: item.id, form: item }); }}
              onNavigate={changePage}
            />
          )}
          {page === "Transactions" && (
            <TransactionsPage
              items={filteredTransactions}
              allCount={transactions.length}
              searchText={searchText}
              setSearchText={setSearchText}
              categoryFilter={categoryFilter}
              setCategoryFilter={setCategoryFilter}
              typeFilter={typeFilter}
              setTypeFilter={setTypeFilter}
              onAdd={() => { setTransactionError(""); setTransactionModal({ form: emptyTransaction() }); }}
              onEdit={(item) => { setTransactionError(""); setTransactionModal({ id: item.id, form: item }); }}
              onDelete={deleteTransaction}
              onExport={exportCsv}
            />
          )}
          {page === "Budgets" && (
            <BudgetsPage
              budgets={monthBudgets}
              transactions={currentMonthTransactions}
              category={budgetCategory}
              setCategory={setBudgetCategory}
              amount={budgetAmount}
              setAmount={setBudgetAmount}
              saving={budgetSaving}
              onSave={saveBudget}
              onDelete={removeBudget}
            />
          )}
          {page === "Analytics" && <AnalyticsPage analytics={analytics} totals={totals} transactions={currentMonthTransactions} />}
          <footer className="footer-note">Your money, at a glance. <span>Private by design.</span><span className="secure-dot" /></footer>
        </div>
      </main>

      {transactionModal && (
        <TransactionModal
          transaction={transactionModal.form}
          editing={Boolean(transactionModal.id)}
          saving={transactionSaving}
          error={transactionError}
          onClose={() => setTransactionModal(null)}
          onSubmit={saveTransaction}
        />
      )}
      {toast && <div className="toast"><Check size={17} />{toast}</div>}
    </div>
  );
}

function todayStringFor(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function SetupScreen() {
  return (
    <div className="setup-screen">
      <div className="setup-card">
        <div className="brand setup-brand"><div className="brand-mark"><Wallet size={19} /></div><span>moneta</span></div>
        <div className="setup-icon"><Settings size={25} /></div>
        <h1>Connect your Supabase project</h1>
        <p>Moneta keeps your financial records private. Add your project URL and public anon key to configure authentication and database access.</p>
        <ol>
          <li>Copy <code>.env.example</code> to <code>.env.local</code>.</li>
          <li>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.</li>
          <li>Run the SQL in <code>supabase/schema.sql</code> in your Supabase SQL Editor.</li>
          <li>Restart the development server.</li>
        </ol>
        <div className="setup-warning"><CircleHelp size={17} />Use the anon/publishable key only. Never expose a service-role key in the browser.</div>
      </div>
    </div>
  );
}

function AuthScreen({ mode, setMode, onSubmit, onForgot, loading, error, notice }) {
  const signup = mode === "signup";
  return (
    <div className="auth-screen">
      <div className="auth-left">
        <div className="auth-brand"><div className="brand-mark"><Wallet size={19} /></div><span>moneta</span></div>
        <div className="auth-art">
          <div className="art-glow" />
          <div className="art-caption"><span className="art-eyebrow">MONEY, MADE CLEAR</span><h2>A calmer way<br />to manage your money.</h2><p>Know where it goes. Make every dollar count.</p></div>
          <div className="floating-card card-back"><span>Monthly savings</span><strong>$2,840.00</strong><small>↑ 12.8% this month</small><div className="mini-bars"><i /><i /><i /><i /><i /><i /><i /></div></div>
          <div className="floating-card card-front"><div><span className="card-icon"><ArrowDownLeft size={16} /></span><span>Income</span></div><strong>$4,250.00</strong><small>This month</small></div>
          <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
        </div>
        <div className="auth-footer">© {new Date().getFullYear()} Moneta. Your finances, your way.</div>
      </div>
      <div className="auth-right">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand"><div className="brand-mark"><Wallet size={19} /></div><span>moneta</span></div>
          <div className="auth-heading"><span className="eyebrow">{signup ? "GET STARTED" : "WELCOME BACK"}</span><h1>{signup ? "Create your account" : "Welcome back"}</h1><p>{signup ? "Start building a healthier relationship with money." : "Sign in to pick up right where you left off."}</p></div>
          {error && <div className="alert alert-error">{error}</div>}
          {notice && <div className="alert alert-success">{notice}</div>}
          <form className="auth-form" onSubmit={onSubmit}>
            {signup && <label>Full name<input name="fullName" type="text" placeholder="Your name" autoComplete="name" required maxLength={100} /></label>}
            <label>Email address<input name="email" type="email" placeholder="you@example.com" autoComplete="email" required /></label>
            <label>Password<input name="password" type="password" placeholder="At least 6 characters" autoComplete={signup ? "new-password" : "current-password"} required minLength={6} /></label>
            {signup && <label>Confirm password<input name="confirmPassword" type="password" placeholder="Enter your password again" autoComplete="new-password" required minLength={6} /></label>}
            {!signup && <div className="forgot-row"><span /> <button type="button" className="text-button" onClick={onForgot}>Forgot password?</button></div>}
            <button className="button button-primary auth-submit" disabled={loading}>{loading ? "Please wait…" : signup ? "Create account" : "Sign in"}<ArrowUpRight size={17} /></button>
          </form>
          <div className="auth-switch">{signup ? "Already have an account?" : "New to Moneta?"} <button className="text-button" onClick={() => setMode(signup ? "login" : "signup")}>{signup ? "Sign in" : "Create account"}</button></div>
          <div className="auth-security"><span className="secure-dot" />Protected with Supabase authentication and row-level security</div>
        </div>
      </div>
    </div>
  );
}

function Dashboard({ name, totals, analytics, transactions, monthTransactions, monthBudgets, loading, onAdd, onEdit, onNavigate }) {
  const recent = [...transactions].slice(0, 5);
  const expenseLimit = monthBudgets.find((budget) => budget.category === "Overall");
  const used = expenseLimit ? (totals.expenses / Number(expenseLimit.amount)) * 100 : 0;
  const statCards = [
    { title: "Total balance", value: money(totals.balance), note: "Across all time", icon: Wallet, tone: "purple", sign: null },
    { title: "Income this month", value: money(totals.income), note: "This calendar month", icon: TrendingUp, tone: "green", sign: "income" },
    { title: "Expenses this month", value: money(totals.expenses), note: "This calendar month", icon: TrendingDown, tone: "orange", sign: "expense" },
    { title: "Monthly savings", value: money(totals.savings), note: "Income minus expenses", icon: DollarSign, tone: "blue", sign: null },
  ];
  return (
    <>
      <div className="page-heading heading-with-action">
        <div><span className="eyebrow">YOUR FINANCES</span><h1>Good {greeting()}, {name} <span className="wave">✦</span></h1><p>Here’s what’s happening with your money.</p></div>
        <button className="button button-primary" onClick={onAdd}><Plus size={17} /> Add transaction</button>
      </div>
      <section className="stat-grid" aria-label="Financial summary">
        {statCards.map(({ title, value, note, icon: Icon, tone }) => (
          <article className="stat-card" key={title}>
            <div className="stat-top"><span>{title}</span><span className={`stat-icon ${tone}`}><Icon size={18} /></span></div>
            <strong className="stat-value">{value}</strong>
            <div className="stat-foot"><span className="stat-period"><CalendarDays size={13} />{note}</span></div>
          </article>
        ))}
      </section>

      <section className="dashboard-grid">
        <article className="panel trend-panel">
          <div className="panel-heading">
            <div><h2>Cash flow</h2><p>Your income and expenses over time</p></div>
            <div className="legend"><span><i className="legend-income" />Income</span><span><i className="legend-expense" />Expenses</span></div>
          </div>
          <div className="chart-summary"><strong>{money(totals.income - totals.expenses, true)}</strong><span className={totals.income - totals.expenses >= 0 ? "positive-text" : "negative-text"}>{totals.income - totals.expenses >= 0 ? "net saved this month" : "net spent this month"}</span></div>
          <div className="chart-area">
            {analytics.monthItems.every((item) => item.income === 0 && item.expenses === 0) ? (
              <EmptyChart text={loading ? "Loading your records…" : "Add a transaction to see your cash flow"} />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.monthItems} margin={{ top: 8, right: 5, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#24b47e" stopOpacity={0.17} /><stop offset="95%" stopColor="#24b47e" stopOpacity={0} /></linearGradient>
                    <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6c63ff" stopOpacity={0.16} /><stop offset="95%" stopColor="#6c63ff" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(value) => `$${value >= 1000 ? `${(value / 1000).toFixed(value % 1000 ? 1 : 0)}k` : value}`} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area type="monotone" dataKey="income" name="Income" stroke="#24b47e" strokeWidth={2.5} fill="url(#incomeFill)" />
                  <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#6c63ff" strokeWidth={2.5} fill="url(#expenseFill)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>

        <article className="panel budget-overview">
          <div className="panel-heading"><div><h2>Monthly budget</h2><p>Your spending limit</p></div><button className="icon-button" aria-label="View budgets" onClick={() => onNavigate("Budgets")}><MoreHorizontal size={19} /></button></div>
          {expenseLimit ? (
            <div className="budget-circle-wrap">
              <div className="budget-circle" style={{ "--progress": `${Math.min(used, 100)}%` }}><div><strong>{Math.round(used)}%</strong><span>used</span></div></div>
              <div className="budget-numbers"><span>Spent <strong>{money(totals.expenses)}</strong></span><span>Budget <strong>{money(expenseLimit.amount)}</strong></span><span className={used >= 90 ? "negative-text" : "remaining-text"}>Remaining <strong>{money(Math.max(0, Number(expenseLimit.amount) - totals.expenses))}</strong></span></div>
              {used >= 80 && <div className={`budget-alert ${used >= 100 ? "over" : ""}`}>{used >= 100 ? "You’ve reached your spending limit." : "You’re approaching your monthly limit."}</div>}
            </div>
          ) : (
            <div className="budget-empty"><div className="budget-empty-icon"><Target size={23} /></div><strong>No monthly limit yet</strong><p>Set a budget and keep your spending on track.</p><button className="button button-outline" onClick={() => onNavigate("Budgets")}>Set a budget <ArrowUpRight size={15} /></button></div>
          )}
          <button className="panel-link" onClick={() => onNavigate("Budgets")}>Manage budgets <ArrowUpRight size={14} /></button>
        </article>
      </section>

      <section className="dashboard-grid lower-grid">
        <article className="panel recent-panel">
          <div className="panel-heading"><div><h2>Recent transactions</h2><p>Your latest money movements</p></div><button className="panel-link" onClick={() => onNavigate("Transactions")}>View all <ArrowUpRight size={14} /></button></div>
          {recent.length > 0 ? (
            <div className="recent-list">{recent.map((item) => <TransactionRow key={item.id} item={item} onEdit={onEdit} />)}</div>
          ) : <EmptyState title="No transactions yet" text="Add your first transaction to get a clearer picture of your finances." onAction={onAdd} actionLabel="Add transaction" />}
        </article>
        <article className="panel category-panel">
          <div className="panel-heading"><div><h2>Spending by category</h2><p>This month’s expenses</p></div><button className="icon-button" aria-label="View analytics" onClick={() => onNavigate("Analytics")}><ArrowUpRight size={17} /></button></div>
          {analytics.categoryTotals.length ? (
            <>
              <div className="donut-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={analytics.categoryTotals} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="91%" paddingAngle={4} stroke="none">{analytics.categoryTotals.map((item, index) => <Cell key={item.name} fill={COLORS[index % COLORS.length]} />)}</Pie><Tooltip content={<ChartTooltip />} /></PieChart>
                </ResponsiveContainer>
                <div className="donut-center"><strong>{money(totals.expenses, true)}</strong><span>Total spent</span></div>
              </div>
              <div className="category-legend">{analytics.categoryTotals.slice(0, 4).map((item, index) => <div key={item.name}><span><i style={{ background: COLORS[index % COLORS.length] }} />{item.name}</span><strong>{money(item.value)}</strong></div>)}</div>
            </>
          ) : <EmptyChart text={monthTransactions.length ? "No expenses this month yet" : "Category spending will show up here"} compact />}
        </article>
      </section>
    </>
  );
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tooltip"><strong>{label}</strong>{payload.map((item) => <div key={item.dataKey}><i style={{ background: item.color }} />{item.name}<b>{money(item.value)}</b></div>)}</div>;
}

function EmptyChart({ text, compact = false }) {
  return <div className={`empty-chart ${compact ? "compact" : ""}`}><div className="empty-chart-icon"><BarChart3 size={21} /></div><span>{text}</span></div>;
}

function EmptyState({ title, text, onAction, actionLabel }) {
  return <div className="empty-state"><div className="empty-chart-icon"><ArrowLeftRight size={20} /></div><strong>{title}</strong><p>{text}</p>{onAction && <button className="button button-outline button-small" onClick={onAction}><Plus size={14} />{actionLabel}</button>}</div>;
}

function TransactionRow({ item, onEdit, onDelete }) {
  const income = item.type === "income";
  return (
    <div className="transaction-row">
      <div className={`transaction-icon ${income ? "income" : ""}`}>{income ? <ArrowDownLeft size={17} /> : <span>{categoryIcon(item.category)}</span>}</div>
      <div className="transaction-main"><strong>{item.title}</strong><span>{item.category} <i /> {dateLabel(item.transaction_date, { month: "short", day: "numeric" })}</span></div>
      <strong className={`transaction-amount ${income ? "positive-text" : ""}`}>{income ? "+" : "−"}{money(item.amount)}</strong>
      {onEdit && <div className="row-actions"><button title="Edit transaction" onClick={() => onEdit(item)}><Pencil size={14} /></button>{onDelete && <button title="Delete transaction" onClick={() => onDelete(item)}><Trash2 size={14} /></button>}</div>}
    </div>
  );
}

function TransactionsPage({ items, allCount, searchText, setSearchText, categoryFilter, setCategoryFilter, typeFilter, setTypeFilter, onAdd, onEdit, onDelete, onExport }) {
  return (
    <>
      <div className="page-heading heading-with-action"><div><span className="eyebrow">YOUR ACTIVITY</span><h1>Transactions</h1><p>Keep track of every dollar coming in and going out.</p></div><button className="button button-primary" onClick={onAdd}><Plus size={17} /> Add transaction</button></div>
      <section className="panel transactions-panel">
        <div className="table-toolbar"><div><h2>All transactions <span className="result-count">{items.length}{allCount !== items.length ? ` of ${allCount}` : ""}</span></h2><p>Search, filter, and manage your financial activity.</p></div><button className="button button-outline button-small" onClick={onExport} disabled={!items.length}><Download size={15} /> Export CSV</button></div>
        <div className="filter-bar">
          <label className="search-field"><Search size={16} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search transactions…" /></label>
          <label className="select-wrap"><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option>All categories</option>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select><ChevronDown size={15} /></label>
          <label className="select-wrap"><select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option>All types</option><option>Income</option><option>Expense</option></select><ChevronDown size={15} /></label>
        </div>
        {items.length ? (
          <div className="table-scroll"><table className="transaction-table"><thead><tr><th>TRANSACTION</th><th>CATEGORY</th><th>DATE</th><th>PAYMENT</th><th>AMOUNT</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td><div className="table-transaction"><span className={`transaction-icon small ${item.type === "income" ? "income" : ""}`}>{item.type === "income" ? <ArrowDownLeft size={15} /> : <span>{categoryIcon(item.category)}</span>}</span><span><strong>{item.title}</strong>{item.description && <small>{item.description}</small>}</span></div></td>
                <td><span className="category-pill">{item.category}</span></td><td>{dateLabel(item.transaction_date)}</td><td><span className="payment-method"><CreditCard size={14} />{item.payment_method}</span></td><td className={`table-amount ${item.type === "income" ? "positive-text" : ""}`}>{item.type === "income" ? "+" : "−"}{money(item.amount)}</td>
                <td><div className="table-actions"><button aria-label={`Edit ${item.title}`} onClick={() => onEdit(item)}><Pencil size={15} /></button><button aria-label={`Delete ${item.title}`} onClick={() => onDelete(item)}><Trash2 size={15} /></button></div></td>
              </tr>
            ))}
          </tbody></table></div>
        ) : <EmptyState title="No matching transactions" text={allCount ? "Try changing your search or filters." : "Your transactions will show up here once you add one."} onAction={allCount ? null : onAdd} actionLabel="Add transaction" />}
      </section>
    </>
  );
}

function BudgetsPage({ budgets, transactions, category, setCategory, amount, setAmount, saving, onSave, onDelete }) {
  const expenseFor = (selectedCategory) =>
    transactions.filter((item) => item.type === "expense" && (selectedCategory === "Overall" || item.category === selectedCategory))
      .reduce((sum, item) => sum + Number(item.amount), 0);
  const overall = budgets.find((item) => item.category === "Overall");
  const overallSpent = expenseFor("Overall");
  return (
    <>
      <div className="page-heading"><span className="eyebrow">PLAN WITH PURPOSE</span><h1>Budgets</h1><p>Set monthly guardrails and make your spending work for you.</p></div>
      <section className="budget-page-grid">
        <article className="panel budget-form-panel">
          <div className="panel-heading"><div><h2>Set a budget</h2><p>For {new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p></div><div className="form-icon"><Target size={18} /></div></div>
          <form className="budget-form" onSubmit={onSave}>
            <label>Budget type<select value={category} onChange={(event) => setCategory(event.target.value)}><option>Overall</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select><small>Choose an overall limit or a category-specific one.</small></label>
            <label>Monthly limit<div className="amount-input"><span>$</span><input type="number" min="0.01" step="0.01" placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} required /></div></label>
            <button className="button button-primary full-button" disabled={saving}>{saving ? "Saving…" : "Save budget"}<ArrowUpRight size={16} /></button>
          </form>
          <div className="budget-tip"><span>✦</span><p><strong>A little planning goes a long way.</strong> Set realistic limits you can stick with, and check back as your month unfolds.</p></div>
        </article>
        <article className="panel budget-summary-panel">
          <div className="panel-heading"><div><h2>This month at a glance</h2><p>Overall spending progress</p></div><span className="month-badge"><CalendarDays size={14} />This month</span></div>
          {overall ? (
            <>
              <div className="summary-amounts"><div><span>Spent so far</span><strong>{money(overallSpent)}</strong></div><div><span>Monthly limit</span><strong>{money(overall.amount)}</strong></div><div><span>Left to spend</span><strong className={overallSpent >= Number(overall.amount) ? "negative-text" : "remaining-text"}>{money(Math.max(0, Number(overall.amount) - overallSpent))}</strong></div></div>
              <BudgetProgress spent={overallSpent} limit={Number(overall.amount)} />
            </>
          ) : <EmptyChart text="Add an overall budget to see your monthly progress" compact />}
          {overall && overallSpent >= Number(overall.amount) * 0.8 && <div className={`budget-alert ${overallSpent >= Number(overall.amount) ? "over" : ""}`}>{overallSpent >= Number(overall.amount) ? "Your overall budget has been reached." : "You’re close to your monthly spending limit."}</div>}
          <div className="summary-note"><span className="secure-dot" />Spending is based on your recorded expenses this month.</div>
        </article>
      </section>
      <section className="panel budget-list-panel">
        <div className="panel-heading"><div><h2>Budget breakdown</h2><p>Individual monthly spending limits</p></div><span className="result-count">{budgets.length} {budgets.length === 1 ? "budget" : "budgets"}</span></div>
        {budgets.length ? <div className="budget-list">{budgets.map((item) => {
          const spent = expenseFor(item.category);
          return (
            <div className="budget-item" key={item.id}>
              <div className="budget-item-icon">{item.category === "Overall" ? <Target size={18} /> : categoryIcon(item.category)}</div>
              <div className="budget-item-content"><div className="budget-item-top"><div><strong>{item.category} budget</strong><span>{money(spent)} spent of {money(item.amount)}</span></div><div className="budget-item-numbers"><strong>{Math.round((spent / Number(item.amount)) * 100)}%</strong><button title={`Remove ${item.category} budget`} onClick={() => onDelete(item)}><Trash2 size={15} /></button></div></div><BudgetProgress spent={spent} limit={Number(item.amount)} /></div>
            </div>
          );
        })}</div> : <EmptyState title="No budgets set yet" text="Set your first monthly limit using the form above." />}
      </section>
    </>
  );
}

function BudgetProgress({ spent, limit }) {
  const percentage = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
  const isHigh = percentage >= 80;
  return <div className={`progress-track ${isHigh ? "progress-high" : ""}`} role="progressbar" aria-valuenow={Math.round(percentage)} aria-valuemin="0" aria-valuemax="100"><span style={{ width: `${percentage}%` }} /></div>;
}

function AnalyticsPage({ analytics, totals, transactions }) {
  const expenseCount = transactions.filter((item) => item.type === "expense").length;
  const incomeCount = transactions.filter((item) => item.type === "income").length;
  const topCategory = analytics.categoryTotals.reduce((top, item) => item.value > (top?.value || 0) ? item : top, null);
  return (
    <>
      <div className="page-heading"><span className="eyebrow">YOUR MONEY, IN FOCUS</span><h1>Reports & analytics</h1><p>Understand your habits and see how your finances are changing.</p></div>
      <section className="analytics-kpis">
        <article className="panel analytics-kpi"><span className="kpi-icon purple"><ArrowDownLeft size={18} /></span><span>Income this month</span><strong>{money(totals.income)}</strong><small>{incomeCount} {incomeCount === 1 ? "income transaction" : "income transactions"}</small></article>
        <article className="panel analytics-kpi"><span className="kpi-icon orange"><ArrowUpRight size={18} /></span><span>Expenses this month</span><strong>{money(totals.expenses)}</strong><small>{expenseCount} {expenseCount === 1 ? "expense transaction" : "expense transactions"}</small></article>
        <article className="panel analytics-kpi"><span className="kpi-icon green"><DollarSign size={18} /></span><span>Savings rate</span><strong>{analytics.savingsRate.toFixed(1)}%</strong><small>Income saved this month</small></article>
        <article className="panel analytics-kpi"><span className="kpi-icon blue"><ShoppingBag size={18} /></span><span>Top category</span><strong className="kpi-category">{topCategory ? topCategory.name : "—"}</strong><small>{topCategory ? `${money(topCategory.value)} spent this month` : "No spending recorded"}</small></article>
      </section>
      <section className="analytics-grid">
        <article className="panel analytics-chart-panel"><div className="panel-heading"><div><h2>Monthly income report</h2><p>Income recorded in the last six months</p></div><span className="chart-label green-label"><i />Income</span></div><div className="analytics-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={analytics.monthItems} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="onlyIncome" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#24b47e" stopOpacity={0.2} /><stop offset="95%" stopColor="#24b47e" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} dy={10} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(value) => `$${value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value}`} /><Tooltip content={<ChartTooltip />} /><Area type="monotone" dataKey="income" name="Income" stroke="#24b47e" strokeWidth={2.5} fill="url(#onlyIncome)" /></AreaChart></ResponsiveContainer></div><div className="chart-total"><span>Total income, last 6 months</span><strong>{money(analytics.sixMonthIncome)}</strong></div></article>
        <article className="panel analytics-chart-panel"><div className="panel-heading"><div><h2>Monthly expense report</h2><p>Spending recorded in the last six months</p></div><span className="chart-label purple-label"><i />Expenses</span></div><div className="analytics-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={analytics.monthItems} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="onlyExpense" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6c63ff" stopOpacity={0.2} /><stop offset="95%" stopColor="#6c63ff" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} dy={10} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(value) => `$${value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value}`} /><Tooltip content={<ChartTooltip />} /><Area type="monotone" dataKey="expenses" name="Expenses" stroke="#6c63ff" strokeWidth={2.5} fill="url(#onlyExpense)" /></AreaChart></ResponsiveContainer></div><div className="chart-total"><span>Total expenses, last 6 months</span><strong>{money(analytics.sixMonthExpenses)}</strong></div></article>
      </section>
      <section className="analytics-grid lower-grid">
        <article className="panel analytics-chart-panel"><div className="panel-heading"><div><h2>Weekly spending trends</h2><p>Expense activity over the past 7 days</p></div><span className="chart-label purple-label"><i />Daily spend</span></div><div className="analytics-chart short-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={analytics.weekly} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="weeklyExpense" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6c63ff" stopOpacity={0.2} /><stop offset="95%" stopColor="#6c63ff" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="var(--chart-grid)" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 12 }} dy={10} /><YAxis axisLine={false} tickLine={false} tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(value) => `$${value}`} /><Tooltip content={<ChartTooltip />} /><Area type="monotone" dataKey="expenses" name="Expenses" stroke="#6c63ff" strokeWidth={2.5} fill="url(#weeklyExpense)" /></AreaChart></ResponsiveContainer></div></article>
        <article className="panel analytics-category-panel"><div className="panel-heading"><div><h2>Category breakdown</h2><p>Where your money went this month</p></div></div>{analytics.categoryTotals.length ? <div className="analytics-category-list">{analytics.categoryTotals.map((item, index) => <div className="analytics-category-row" key={item.name}><span><i style={{ background: COLORS[index % COLORS.length] }} />{item.name}</span><div className="category-bar"><i style={{ width: `${(item.value / (analytics.categoryTotals[0]?.value || 1)) * 100}%`, background: COLORS[index % COLORS.length] }} /></div><strong>{money(item.value)}</strong></div>)}</div> : <EmptyChart text="No category data for this month yet" compact />}</article>
      </section>
    </>
  );
}

function TransactionModal({ transaction, editing, saving, error, onClose, onSubmit }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="transaction-modal-title">
        <div className="modal-heading"><div><span className="eyebrow">{editing ? "UPDATE DETAILS" : "NEW ENTRY"}</span><h2 id="transaction-modal-title">{editing ? "Edit transaction" : "Add transaction"}</h2><p>Capture the details so your dashboard stays up to date.</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={19} /></button></div>
        {error && <div className="alert alert-error">{error}</div>}
        <form className="transaction-form" onSubmit={onSubmit}>
          <label>Transaction type<div className="type-toggle"><label className={transaction.type === "expense" ? "selected expense-selected" : ""}><input type="radio" name="type" value="expense" defaultChecked={transaction.type === "expense"} /> <ArrowUpRight size={15} /> Expense</label><label className={transaction.type === "income" ? "selected income-selected" : ""}><input type="radio" name="type" value="income" defaultChecked={transaction.type === "income"} /> <ArrowDownLeft size={15} /> Income</label></div></label>
          <label>Title<input name="title" type="text" defaultValue={transaction.title} placeholder="e.g. Weekly groceries" maxLength={120} required /></label>
          <div className="form-row">
            <label>Amount<div className="amount-input"><span>$</span><input name="amount" type="number" min="0.01" step="0.01" defaultValue={transaction.amount || ""} placeholder="0.00" required /></div></label>
            <label>Category<select name="category" defaultValue={transaction.category || "Other"}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <div className="form-row">
            <label>Date<input name="transaction_date" type="date" defaultValue={transaction.transaction_date || todayString()} required /></label>
            <label>Payment method<select name="payment_method" defaultValue={transaction.payment_method || "Other"}>{METHODS.map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <label>Description <span className="optional">(optional)</span><textarea name="description" rows="3" defaultValue={transaction.description || ""} placeholder="Add a note…" maxLength={500} /></label>
          <div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Add transaction"}<Check size={16} /></button></div>
        </form>
      </section>
    </div>
  );
}

export default App;
