/* ==========================================================================
   SplitSmart View Renderers
   ========================================================================== */

(function (global) {
  'use strict';

  const CATEGORY_META = {
    Food: { icon: 'utensils', bg: '#F5F3FF', color: '#7C3AED' },
    Travel: { icon: 'plane', bg: '#EFF6FF', color: '#2563EB' },
    Rent: { icon: 'home', bg: '#EDE9FE', color: '#5B21B6' },
    Shopping: { icon: 'shopping-bag', bg: '#FDF2F8', color: '#DB2777' },
    Utilities: { icon: 'zap', bg: '#F0FDFA', color: '#0D9488' },
    Other: { icon: 'tag', bg: '#FFFBEB', color: '#D97706' }
  };

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function initials(name) {
    const clean = String(name || 'U').replace(/\(You\)/gi, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase() || 'U';
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatRelativeTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ' · ' +
      d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  }

  function categoryBadge(cat) {
    const meta = CATEGORY_META[cat] || CATEGORY_META.Other;
    return '<span class="cat-badge" style="background:' + meta.bg + ';color:' + meta.color + ';">' +
      global.SplitSmart.Icons.icon(meta.icon, 13) + esc(cat) + '</span>';
  }

  function noGroupsEmptyState(title, subtitle) {
    return (
      '<div class="card"><div class="empty-state">' +
      '<div class="empty-state-icon">' + global.SplitSmart.Icons.icon('users', 26) + '</div>' +
      '<h4>' + esc(title || 'No expense groups yet') + '</h4>' +
      '<p>' + esc(subtitle || 'Create your first group for roommates, a trip, or friends to start tracking and splitting bills.') + '</p>' +
      '<button class="btn btn-primary mt-4" data-action="open-create-group">' +
      global.SplitSmart.Icons.icon('folder-plus', 17) + 'Create New Group</button>' +
      '</div></div>'
    );
  }

  /* --------------------------------------------------------------------------
     1. Dashboard View
     -------------------------------------------------------------------------- */
  function renderDashboard(ctx) {
    const Store = global.SplitSmart.Store;
    const Calc = global.SplitSmart.Calc;
    const Icons = global.SplitSmart.Icons;
    const state = Store.getState();
    const sym = state.settings.currencySymbol || '₹';
    const dec = state.settings.showDecimals !== false;
    const group = Store.getActiveGroup();

    if (!group) {
      return noGroupsEmptyState('Welcome to SplitSmart!', 'Create your first expense-sharing group to unlock your dashboard, charts, and smart bill splitting.');
    }

    const expenses = Store.getGroupExpenses(group.id);
    const settlements = Store.getGroupSettlements(group.id);
    const balances = Calc.computeGroupBalances(group, expenses, settlements);
    const youId = group.currentUserId || (group.members[0] && group.members[0].id);
    const yourBal = balances.byId[youId] || { paid: 0, share: 0, netBalance: 0, netPaise: 0 };

    const netClass = yourBal.netPaise > 1 ? 'kpi-positive' : (yourBal.netPaise < -1 ? 'kpi-negative' : '');
    const netValueClass = yourBal.netPaise > 1 ? 'positive' : (yourBal.netPaise < -1 ? 'negative' : '');
    const netLabel = yourBal.netPaise > 1 ? 'You Are Owed' : (yourBal.netPaise < -1 ? 'You Owe' : 'Your Net Balance');
    const netSub = yourBal.netPaise > 1
      ? 'Others owe you across ' + group.name
      : (yourBal.netPaise < -1 ? 'Pending settlement in ' + group.name : 'All settled up in this group!');
    const netIconName = yourBal.netPaise > 1 ? 'trending-up' : (yourBal.netPaise < -1 ? 'trending-down' : 'check-circle');
    const netIconCls = yourBal.netPaise > 1 ? 'success' : (yourBal.netPaise < -1 ? 'danger' : '');

    let html = '';

    // KPI Grid
    html += '<div class="kpi-grid">';
    html +=
      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">Total Group Expenses</span><div class="kpi-icon">' + Icons.icon('wallet', 19) + '</div></div>' +
      '<div class="kpi-value">' + Calc.formatINR(balances.totalExpenses, sym, dec) + '</div>' +
      '<div class="kpi-sub">' + expenses.length + ' transaction' + (expenses.length === 1 ? '' : 's') + ' in ' + esc(group.name) + '</div>' +
      '</div>';

    html +=
      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">Your Paid Amount</span><div class="kpi-icon">' + Icons.icon('receipt', 19) + '</div></div>' +
      '<div class="kpi-value">' + Calc.formatINR(yourBal.paid, sym, dec) + '</div>' +
      '<div class="kpi-sub">Paid directly by ' + esc(yourBal.member ? yourBal.member.name : 'You') + '</div>' +
      '</div>';

    html +=
      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">Your Share</span><div class="kpi-icon">' + Icons.icon('pie-chart', 19) + '</div></div>' +
      '<div class="kpi-value">' + Calc.formatINR(yourBal.share, sym, dec) + '</div>' +
      '<div class="kpi-sub">Your split portion of group bills</div>' +
      '</div>';

    html +=
      '<div class="kpi-card ' + netClass + '">' +
      '<div class="kpi-top"><span class="kpi-label">' + netLabel + '</span><div class="kpi-icon ' + netIconCls + '">' + Icons.icon(netIconName, 19) + '</div></div>' +
      '<div class="kpi-value ' + netValueClass + '">' +
      (Math.abs(yourBal.netPaise) <= 1 ? Calc.formatINR(0, sym, dec) : Calc.formatINR(Math.abs(yourBal.netBalance), sym, dec)) +
      '</div>' +
      '<div class="kpi-sub">' + esc(netSub) + '</div>' +
      '</div>';
    html += '</div>';

    // Charts Row
    html += '<div class="dashboard-charts-grid">';
    html +=
      '<div class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group"><h3>Monthly Expense Overview</h3><p>6-month spending analytics for ' + esc(group.name) + '</p></div>' +
      '<span class="badge badge-purple">' + Icons.icon('bar-chart-3', 13) + ' Analytics</span>' +
      '</div>' +
      '<div id="monthlyChartContainer" class="chart-container"></div>' +
      '</div>';

    html +=
      '<div class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group"><h3>Category Breakdown</h3><p>Share of spending by category</p></div>' +
      '<span class="badge badge-purple">' + Icons.icon('pie-chart', 13) + ' Categories</span>' +
      '</div>' +
      '<div id="categoryChartContainer" class="chart-container"></div>' +
      '</div>';
    html += '</div>';

    // Bottom Row: Recent Transactions + Group Members
    html += '<div class="dashboard-bottom-grid">';

    // Recent Transactions
    html += '<div class="card"><div class="card-header">' +
      '<div class="card-title-group"><h3>Recent Transactions</h3><p>Latest shared expenses in ' + esc(group.name) + '</p></div>' +
      '<button class="btn btn-secondary btn-sm" data-nav="history">View All</button>' +
      '</div>';

    if (expenses.length === 0) {
      html +=
        '<div class="empty-state" style="padding:28px 16px;">' +
        '<div class="empty-state-icon">' + Icons.icon('receipt', 22) + '</div>' +
        '<h4>No expenses yet</h4>' +
        '<p>Add your first shared expense to start splitting bills automatically.</p>' +
        '<button class="btn btn-primary btn-sm mt-4" data-nav="add-expense">' + Icons.icon('plus', 15) + ' Add Expense</button>' +
        '</div>';
    } else {
      html += '<div class="list-stack">';
      expenses.slice(0, 5).forEach(function (exp) {
        const meta = CATEGORY_META[exp.category] || CATEGORY_META.Other;
        const payer = group.members.find(function (m) { return m.id === exp.paidBy; });
        html +=
          '<div class="tx-item" style="cursor:pointer;" data-action="view-expense" data-id="' + exp.id + '">' +
          '<div class="tx-left">' +
          '<div class="tx-icon" style="background:' + meta.bg + ';color:' + meta.color + ';">' + Icons.icon(meta.icon, 18) + '</div>' +
          '<div class="tx-meta">' +
          '<div class="tx-title">' + esc(exp.title) + '</div>' +
          '<div class="tx-sub">Paid by <strong>' + esc(payer ? payer.name : 'Unknown') + '</strong> · ' + formatDate(exp.date) + ' · ' + exp.splitMethod.toUpperCase() + '</div>' +
          '</div>' +
          '</div>' +
          '<div class="tx-amount">' + Calc.formatINR(exp.amount, sym, dec) + '</div>' +
          '</div>';
      });
      html += '</div>';
    }
    html += '</div>';

    // Group Members + Recent Activity Column
    html += '<div class="list-stack" style="gap:20px;">';

    // Group Members Card
    html += '<div class="card"><div class="card-header">' +
      '<div class="card-title-group"><h3>Group Members (' + group.members.length + ')</h3><p>Individual net balances in ' + esc(group.name) + '</p></div>' +
      '<button class="btn btn-outline btn-sm" data-nav="groups">Manage</button>' +
      '</div><div class="list-stack">';

    balances.members.forEach(function (b) {
      const badgeCls = b.netPaise > 1 ? 'badge-success' : (b.netPaise < -1 ? 'badge-danger' : 'badge-neutral');
      const badgeText = b.netPaise > 1
        ? ('+' + Calc.formatINR(b.netBalance, sym, dec))
        : (b.netPaise < -1 ? Calc.formatINR(b.netBalance, sym, dec) : 'Settled');
      html +=
        '<div class="tx-item">' +
        '<div class="tx-left">' +
        '<div class="avatar avatar-sm">' + esc(initials(b.member.name)) + '</div>' +
        '<div class="tx-meta">' +
        '<div class="tx-title">' + esc(b.member.name) + (b.member.id === youId ? ' <span class="badge badge-purple" style="font-size:0.65rem;padding:1px 6px;">You</span>' : '') + '</div>' +
        '<div class="tx-sub">Paid ' + Calc.formatINR(b.paid, sym, false) + ' · Share ' + Calc.formatINR(b.share, sym, false) + '</div>' +
        '</div>' +
        '</div>' +
        '<span class="badge ' + badgeCls + '">' + badgeText + '</span>' +
        '</div>';
    });
    html += '</div></div>';

    // Recent Activity Card
    const groupActivities = state.activities.filter(function (a) { return a.groupId === group.id; }).slice(0, 4);
    html += '<div class="card"><div class="card-header">' +
      '<div class="card-title-group"><h3>Recent Activity</h3><p>Latest updates in this group</p></div>' +
      Icons.icon('activity', 18) +
      '</div>';
    if (groupActivities.length === 0) {
      html += '<p class="text-muted" style="font-size:0.85rem;">No recent activity recorded yet.</p>';
    } else {
      groupActivities.forEach(function (act) {
        html +=
          '<div class="activity-item">' +
          '<div class="activity-dot"></div>' +
          '<div><div class="activity-text">' + esc(act.text) + '</div>' +
          '<div class="activity-time">' + formatRelativeTime(act.timestamp) + '</div></div>' +
          '</div>';
      });
    }
    html += '</div></div></div>';

    return html;
  }

  /* --------------------------------------------------------------------------
     2. My Groups View
     -------------------------------------------------------------------------- */
  function renderGroups(ctx) {
    const Store = global.SplitSmart.Store;
    const Calc = global.SplitSmart.Calc;
    const Icons = global.SplitSmart.Icons;
    const state = Store.getState();
    const sym = state.settings.currencySymbol || '₹';
    const dec = state.settings.showDecimals !== false;
    const activeGroup = Store.getActiveGroup();

    let html =
      '<div class="flex-between mb-4">' +
      '<div>' +
      '<h3 style="font-size:1.1rem;font-weight:800;color:var(--purple-950);">Your Expense Groups (' + state.groups.length + ')</h3>' +
      '<p class="text-muted" style="font-size:0.85rem;">Organize separate groups for roommates, group trips, family budgets, or weekend outings.</p>' +
      '</div>' +
      '<button class="btn btn-primary" data-action="open-create-group">' + Icons.icon('folder-plus', 17) + ' Create New Group</button>' +
      '</div>';

    if (state.groups.length === 0) {
      return html + noGroupsEmptyState();
    }

    html += '<div class="cards-grid">';
    state.groups.forEach(function (g) {
      const exps = Store.getGroupExpenses(g.id);
      const stls = Store.getGroupSettlements(g.id);
      const bal = Calc.computeGroupBalances(g, exps, stls);
      const isActive = activeGroup && activeGroup.id === g.id;
      const youBal = bal.byId[g.currentUserId] || { netBalance: 0, netPaise: 0 };
      const statusBadge = youBal.netPaise > 1
        ? '<span class="badge badge-success">Owed ' + Calc.formatINR(youBal.netBalance, sym, dec) + '</span>'
        : (youBal.netPaise < -1
          ? '<span class="badge badge-danger">You owe ' + Calc.formatINR(Math.abs(youBal.netBalance), sym, dec) + '</span>'
          : '<span class="badge badge-neutral">Settled</span>');

      html +=
        '<div class="card card-hover group-card ' + (isActive ? 'active-group' : '') + '">' +
        '<div class="flex-between">' +
        '<span class="badge badge-purple">' + esc(g.type || 'Group') + '</span>' +
        (isActive ? '<span class="badge badge-success">' + Icons.icon('check', 12) + ' Active</span>' : statusBadge) +
        '</div>' +
        '<div>' +
        '<h3 style="font-size:1.08rem;font-weight:800;color:var(--purple-950);">' + esc(g.name) + '</h3>' +
        '<p class="text-muted" style="font-size:0.83rem;margin-top:4px;min-height:36px;">' + esc(g.description || 'Shared expense group') + '</p>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;background:var(--lavender-50);padding:12px;border-radius:12px;border:1px solid var(--border-subtle);">' +
        '<div><div class="text-muted" style="font-size:0.72rem;font-weight:600;">Total Spent</div><div style="font-weight:800;color:var(--purple-950);">' + Calc.formatINR(bal.totalExpenses, sym, dec) + '</div></div>' +
        '<div><div class="text-muted" style="font-size:0.72rem;font-weight:600;">Your Status</div><div style="margin-top:2px;">' + statusBadge + '</div></div>' +
        '</div>' +
        '<div>' +
        '<div class="text-muted" style="font-size:0.75rem;font-weight:700;margin-bottom:7px;">MEMBERS (' + g.members.length + ')</div>' +
        '<div class="member-chips">' +
        g.members.map(function (m) {
          return '<span class="member-chip"><span class="avatar avatar-sm" style="width:22px;height:22px;font-size:0.62rem;">' + esc(initials(m.name)) + '</span>' + esc(m.name) + '</span>';
        }).join('') +
        '</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;margin-top:auto;padding-top:8px;border-top:1px solid var(--border-subtle);flex-wrap:wrap;">' +
        (!isActive
          ? '<button class="btn btn-primary btn-sm" style="flex:1;" data-action="select-group" data-id="' + g.id + '">Open Group</button>'
          : '<button class="btn btn-secondary btn-sm" style="flex:1;" data-nav="dashboard">View Dashboard</button>') +
        '<button class="btn btn-outline btn-sm" data-action="edit-group" data-id="' + g.id + '" title="Edit Group & Members">' + Icons.icon('pencil', 14) + ' Edit</button>' +
        '<button class="btn btn-danger-soft btn-sm btn-icon" data-action="delete-group" data-id="' + g.id + '" title="Delete Group">' + Icons.icon('trash-2', 14) + '</button>' +
        '</div>' +
        '</div>';
    });
    html += '</div>';

    // Inline Member Management Panel for Active Group
    if (activeGroup) {
      const exps = Store.getGroupExpenses(activeGroup.id);
      const stls = Store.getGroupSettlements(activeGroup.id);
      const bal = Calc.computeGroupBalances(activeGroup, exps, stls);

      html +=
        '<div class="card mt-4" style="margin-top:24px;">' +
        '<div class="card-header">' +
        '<div class="card-title-group"><h3>Manage Members — ' + esc(activeGroup.name) + '</h3><p>Add new members, edit names, or remove inactive members.</p></div>' +
        '<form id="quickAddMemberForm" style="display:flex;gap:8px;align-items:center;">' +
        '<input type="text" id="quickMemberName" class="form-control" placeholder="New member name..." style="width:200px;padding:8px 12px;" required />' +
        '<button type="submit" class="btn btn-primary btn-sm">' + Icons.icon('user-plus', 15) + ' Add Member</button>' +
        '</form>' +
        '</div>' +
        '<div class="table-responsive"><table class="data-table">' +
        '<thead><tr><th>Member</th><th>Role</th><th>Total Paid</th><th>Total Share</th><th>Net Balance</th><th>Actions</th></tr></thead><tbody>';

      bal.members.forEach(function (b) {
        const isYou = b.member.id === activeGroup.currentUserId;
        const netCls = b.netPaise > 1 ? 'text-positive' : (b.netPaise < -1 ? 'text-negative' : 'text-muted');
        html +=
          '<tr>' +
          '<td><div style="display:flex;align-items:center;gap:10px;"><div class="avatar avatar-sm">' + esc(initials(b.member.name)) + '</div><strong>' + esc(b.member.name) + '</strong></div></td>' +
          '<td>' + (isYou ? '<span class="badge badge-purple">Current User (You)</span>' : '<button class="btn btn-outline btn-sm" data-action="set-you" data-group="' + activeGroup.id + '" data-member="' + b.member.id + '">Set as You</button>') + '</td>' +
          '<td>' + Calc.formatINR(b.paid, sym, dec) + '</td>' +
          '<td>' + Calc.formatINR(b.share, sym, dec) + '</td>' +
          '<td class="' + netCls + '">' + (b.netPaise > 1 ? '+' : '') + Calc.formatINR(b.netBalance, sym, dec) + '</td>' +
          '<td><div class="table-actions">' +
          '<button class="btn btn-outline btn-sm" data-action="rename-member" data-group="' + activeGroup.id + '" data-member="' + b.member.id + '">' + Icons.icon('pencil', 13) + ' Rename</button>' +
          '<button class="btn btn-danger-soft btn-sm" data-action="remove-member" data-group="' + activeGroup.id + '" data-member="' + b.member.id + '">' + Icons.icon('trash-2', 13) + ' Remove</button>' +
          '</div></td>' +
          '</tr>';
      });
      html += '</tbody></table></div></div>';
    }

    return html;
  }

  /* --------------------------------------------------------------------------
     3. Add / Edit Expense View (Smart Split Calculator)
     -------------------------------------------------------------------------- */
  function renderAddExpense(ctx) {
    const Store = global.SplitSmart.Store;
    const Icons = global.SplitSmart.Icons;
    const state = Store.getState();

    if (state.groups.length === 0) {
      return noGroupsEmptyState('Create a group first', 'Expenses belong to a group. Create a group to start splitting bills.');
    }

    const draft = ctx.expenseDraft;
    const group = state.groups.find(function (g) { return g.id === draft.groupId; }) || Store.getActiveGroup();
    const isEditing = Boolean(ctx.editingExpenseId);
    const categories = ['Food', 'Travel', 'Rent', 'Shopping', 'Utilities', 'Other'];

    let html = '<div class="two-col-grid">';

    // Left Column: Expense Form + Smart Split Calculator
    html += '<div class="card">';
    html += '<div class="card-header">' +
      '<div class="card-title-group"><h3>' + (isEditing ? 'Edit Shared Expense' : 'Add New Expense') + '</h3>' +
      '<p>' + (isEditing ? 'Update expense details and recalculate participant shares.' : 'Fill in bill details and pick Equal, Custom, or Percentage split.') + '</p></div>' +
      (isEditing ? '<button type="button" class="btn btn-outline btn-sm" data-action="cancel-edit-expense">Cancel Edit</button>' : '') +
      '</div>';

    html += '<form id="expenseForm" novalidate>';
    html += '<div class="form-grid">';

    // Group Selector
    html +=
      '<div class="form-group">' +
      '<label class="form-label" for="expGroup">Expense Group<span class="required-star">*</span></label>' +
      '<select id="expGroup" class="form-control">' +
      state.groups.map(function (g) {
        return '<option value="' + g.id + '"' + (g.id === group.id ? ' selected' : '') + '>' + esc(g.name) + '</option>';
      }).join('') +
      '</select>' +
      '</div>';

    // Date
    html +=
      '<div class="form-group">' +
      '<label class="form-label" for="expDate">Date<span class="required-star">*</span></label>' +
      '<input type="date" id="expDate" class="form-control" value="' + esc(draft.date) + '" required />' +
      '<span class="field-error" id="errExpDate"></span>' +
      '</div>';

    // Title
    html +=
      '<div class="form-group full-width">' +
      '<label class="form-label" for="expTitle">Expense Title<span class="required-star">*</span></label>' +
      '<input type="text" id="expTitle" class="form-control" placeholder="e.g., Dinner at Thalassa, Monthly Rent, Cab Ride..." value="' + esc(draft.title) + '" required />' +
      '<span class="field-error" id="errExpTitle"></span>' +
      '</div>';

    // Amount
    html +=
      '<div class="form-group">' +
      '<label class="form-label" for="expAmount">Total Amount (₹)<span class="required-star">*</span></label>' +
      '<div class="input-with-prefix"><span class="input-prefix">₹</span>' +
      '<input type="number" id="expAmount" class="form-control" step="0.01" min="0.01" placeholder="0.00" value="' + esc(draft.amount) + '" required />' +
      '</div>' +
      '<span class="field-error" id="errExpAmount"></span>' +
      '</div>';

    // Paid By
    html +=
      '<div class="form-group">' +
      '<label class="form-label" for="expPaidBy">Paid By<span class="required-star">*</span></label>' +
      '<select id="expPaidBy" class="form-control">' +
      group.members.map(function (m) {
        return '<option value="' + m.id + '"' + (m.id === draft.paidBy ? ' selected' : '') + '>' + esc(m.name) + '</option>';
      }).join('') +
      '</select>' +
      '</div>';

    // Category Pills
    html +=
      '<div class="form-group full-width">' +
      '<label class="form-label">Expense Category<span class="required-star">*</span></label>' +
      '<div class="category-pills">' +
      categories.map(function (cat) {
        const meta = CATEGORY_META[cat];
        const active = draft.category === cat ? ' active' : '';
        return '<button type="button" class="category-pill-btn' + active + '" data-action="pick-category" data-category="' + cat + '">' +
          Icons.icon(meta.icon, 15) + cat + '</button>';
      }).join('') +
      '</div>' +
      '</div>';

    // Description
    html +=
      '<div class="form-group full-width">' +
      '<label class="form-label" for="expDesc">Description <span class="text-muted" style="font-weight:500;">(Optional)</span></label>' +
      '<textarea id="expDesc" class="form-control" placeholder="Add bill notes, restaurant details, or invoice reference...">' + esc(draft.description) + '</textarea>' +
      '</div>';

    // Smart Split Method
    html +=
      '<div class="form-group full-width">' +
      '<label class="form-label">Smart Split Method</label>' +
      '<div class="split-tabs">' +
      '<button type="button" class="split-tab ' + (draft.splitMethod === 'equal' ? 'active' : '') + '" data-action="pick-split-method" data-method="equal">' + Icons.icon('equal', 15) + ' Equal Split</button>' +
      '<button type="button" class="split-tab ' + (draft.splitMethod === 'custom' ? 'active' : '') + '" data-action="pick-split-method" data-method="custom">' + Icons.icon('sliders', 15) + ' Custom Split</button>' +
      '<button type="button" class="split-tab ' + (draft.splitMethod === 'percentage' ? 'active' : '') + '" data-action="pick-split-method" data-method="percentage">' + Icons.icon('percent', 15) + ' Percentage Split</button>' +
      '</div>' +
      '</div>';

    // Participants & Split Inputs
    html += '<div class="form-group full-width">';
    html +=
      '<div class="participants-toolbar">' +
      '<label class="form-label" style="margin:0;">Select Participants (' + draft.participants.length + ' of ' + group.members.length + ')</label>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
      '<button type="button" class="btn btn-outline btn-sm" data-action="participants-all">Select All</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-action="participants-none">Clear</button>' +
      (draft.splitMethod === 'custom' ? '<button type="button" class="btn btn-secondary btn-sm" data-action="distribute-custom">Auto-Fill Remaining</button>' : '') +
      (draft.splitMethod === 'percentage' ? '<button type="button" class="btn btn-secondary btn-sm" data-action="equalize-pct">Split % Equally</button>' : '') +
      '</div></div>';

    html += '<div id="participantsContainer" class="participant-list"></div>';
    html += '<div id="splitValidationContainer"></div>';
    html += '</div>';

    html += '</div>'; // end form-grid

    html +=
      '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:20px;">' +
      '<button type="button" class="btn btn-outline" data-action="reset-expense-form">Reset Form</button>' +
      '<button type="submit" class="btn btn-primary" id="saveExpenseBtn">' +
      Icons.icon('check-circle', 17) + (isEditing ? ' Save Expense Changes' : ' Add Shared Expense') +
      '</button>' +
      '</div>';
    html += '</form></div>';

    // Right Column: Live Split Calculator Summary
    html +=
      '<div class="summary-box">' +
      '<div class="card-header" style="margin-bottom:12px;">' +
      '<div class="card-title-group"><h3>Live Split Preview</h3><p>Real-time breakdown per participant</p></div>' +
      '<span class="badge badge-purple">' + Icons.icon('sparkles', 13) + ' Auto-Calculated</span>' +
      '</div>' +
      '<div id="liveSplitPreview"></div>' +
      '</div>';

    html += '</div>';
    return html;
  }

  /* --------------------------------------------------------------------------
     4. Balances & Settlements View
     -------------------------------------------------------------------------- */
  function renderBalances(ctx) {
    const Store = global.SplitSmart.Store;
    const Calc = global.SplitSmart.Calc;
    const Icons = global.SplitSmart.Icons;
    const state = Store.getState();
    const sym = state.settings.currencySymbol || '₹';
    const dec = state.settings.showDecimals !== false;
    const group = Store.getActiveGroup();

    if (!group) {
      return noGroupsEmptyState();
    }

    const expenses = Store.getGroupExpenses(group.id);
    const settlements = Store.getGroupSettlements(group.id);
    const balances = Calc.computeGroupBalances(group, expenses, settlements);
    const simplified = Calc.minimizeTransactions(balances);

    let html = '';

    // Suggested Settlements Card
    html += '<div class="card mb-4">';
    html += '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h3>Who Should Pay Whom — Simplified Settlements</h3>' +
      '<p>Smart debt minimization reduces group repayments to the fewest possible transfers (' + simplified.length + ' transaction' + (simplified.length === 1 ? '' : 's') + ').</p>' +
      '</div>' +
      '<button class="btn btn-secondary btn-sm" data-action="open-custom-settlement">' + Icons.icon('plus', 15) + ' Record Custom Settlement</button>' +
      '</div>';

    if (simplified.length === 0) {
      html +=
        '<div class="empty-state" style="padding:30px 18px;">' +
        '<div class="empty-state-icon" style="background:var(--success-50);color:var(--success-600);">' + Icons.icon('check-circle', 26) + '</div>' +
        '<h4>All settled up in ' + esc(group.name) + '!</h4>' +
        '<p>Every member\'s payments and shares are balanced. No pending transfers needed.</p>' +
        '</div>';
    } else {
      html += '<div class="list-stack">';
      simplified.forEach(function (tx) {
        html +=
          '<div class="settlement-card">' +
          '<div class="settlement-flow">' +
          '<div style="display:flex;align-items:center;gap:9px;">' +
          '<div class="avatar avatar-sm">' + esc(initials(tx.fromName)) + '</div>' +
          '<strong style="color:var(--purple-950);">' + esc(tx.fromName) + '</strong>' +
          '</div>' +
          '<div class="settlement-arrow">pays ' + Calc.formatINR(tx.amount, sym, dec) + ' ' + Icons.icon('arrow-right', 14) + '</div>' +
          '<div style="display:flex;align-items:center;gap:9px;">' +
          '<div class="avatar avatar-sm">' + esc(initials(tx.toName)) + '</div>' +
          '<strong style="color:var(--purple-950);">' + esc(tx.toName) + '</strong>' +
          '</div>' +
          '</div>' +
          '<button class="btn btn-success btn-sm" data-action="mark-settled" data-from="' + tx.fromId + '" data-to="' + tx.toId + '" data-amount="' + tx.amount + '">' +
          Icons.icon('check-circle', 15) + ' Mark as Settled</button>' +
          '</div>';
      });
      html += '</div>';
    }
    html += '</div>';

    // Individual Balances Table
    html += '<div class="card mb-4">';
    html += '<div class="card-header">' +
      '<div class="card-title-group"><h3>Individual Member Balances</h3><p>Total paid, total share, settlements, and net balance for ' + esc(group.name) + '</p></div>' +
      '<span class="badge badge-purple">Total Pool: ' + Calc.formatINR(balances.totalExpenses, sym, dec) + '</span>' +
      '</div>';
    html += '<div class="table-responsive"><table class="data-table">' +
      '<thead><tr><th>Member</th><th>Total Paid</th><th>Total Share</th><th>Settled Paid</th><th>Settled Received</th><th>Net Balance</th><th>Status</th></tr></thead><tbody>';

    balances.members.forEach(function (b) {
      const statusBadge = b.netPaise > 1
        ? '<span class="badge badge-success">Gets Back</span>'
        : (b.netPaise < -1 ? '<span class="badge badge-danger">Owes Group</span>' : '<span class="badge badge-neutral">Settled</span>');
      const netCls = b.netPaise > 1 ? 'text-positive' : (b.netPaise < -1 ? 'text-negative' : 'text-muted');
      html +=
        '<tr>' +
        '<td><div style="display:flex;align-items:center;gap:10px;"><div class="avatar avatar-sm">' + esc(initials(b.member.name)) + '</div><strong>' + esc(b.member.name) + '</strong></div></td>' +
        '<td>' + Calc.formatINR(b.paid, sym, dec) + '</td>' +
        '<td>' + Calc.formatINR(b.share, sym, dec) + '</td>' +
        '<td>' + Calc.formatINR(b.settlementsPaid, sym, dec) + '</td>' +
        '<td>' + Calc.formatINR(b.settlementsReceived, sym, dec) + '</td>' +
        '<td class="' + netCls + '">' + (b.netPaise > 1 ? '+' : '') + Calc.formatINR(b.netBalance, sym, dec) + '</td>' +
        '<td>' + statusBadge + '</td>' +
        '</tr>';
    });
    html += '</tbody></table></div></div>';

    // Recorded Settlement History
    html += '<div class="card">';
    html += '<div class="card-header"><div class="card-title-group"><h3>Settlement History</h3><p>Completed repayments recorded in ' + esc(group.name) + '</p></div></div>';
    if (settlements.length === 0) {
      html += '<p class="text-muted" style="font-size:0.86rem;">No settlements have been recorded yet. Click "Mark as Settled" above when a member pays back.</p>';
    } else {
      html += '<div class="list-stack">';
      settlements.forEach(function (s) {
        const fromM = group.members.find(function (m) { return m.id === s.fromId; });
        const toM = group.members.find(function (m) { return m.id === s.toId; });
        html +=
          '<div class="tx-item">' +
          '<div class="tx-left">' +
          '<div class="tx-icon" style="background:var(--success-50);color:var(--success-600);">' + Icons.icon('check-circle', 18) + '</div>' +
          '<div class="tx-meta">' +
          '<div class="tx-title">' + esc(fromM ? fromM.name : 'Member') + ' paid ' + esc(toM ? toM.name : 'Member') + '</div>' +
          '<div class="tx-sub">' + formatDate(s.date) + (s.note ? ' · ' + esc(s.note) : '') + '</div>' +
          '</div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:12px;">' +
          '<span class="text-positive">' + Calc.formatINR(s.amount, sym, dec) + '</span>' +
          '<button class="btn btn-danger-soft btn-sm btn-icon" data-action="delete-settlement" data-id="' + s.id + '" title="Undo Settlement">' + Icons.icon('trash-2', 14) + '</button>' +
          '</div>' +
          '</div>';
      });
      html += '</div>';
    }
    html += '</div>';

    return html;
  }

  /* --------------------------------------------------------------------------
     5. Expense History View
     -------------------------------------------------------------------------- */
  function renderHistory(ctx) {
    const Store = global.SplitSmart.Store;
    const Calc = global.SplitSmart.Calc;
    const Icons = global.SplitSmart.Icons;
    const state = Store.getState();
    const sym = state.settings.currencySymbol || '₹';
    const dec = state.settings.showDecimals !== false;
    const group = Store.getActiveGroup();

    if (!group && !ctx.historyFilters.allGroups) {
      return noGroupsEmptyState();
    }

    const baseExpenses = ctx.historyFilters.allGroups
      ? state.expenses.slice().sort(function (a, b) { return b.date.localeCompare(a.date); })
      : Store.getGroupExpenses(group.id);

    const q = (ctx.historyFilters.search || '').trim().toLowerCase();
    const catFilter = ctx.historyFilters.category || 'All';
    const splitFilter = ctx.historyFilters.splitMethod || 'All';

    const filtered = baseExpenses.filter(function (exp) {
      const grp = state.groups.find(function (g) { return g.id === exp.groupId; });
      const payer = grp && grp.members.find(function (m) { return m.id === exp.paidBy; });
      const matchesCat = catFilter === 'All' || exp.category === catFilter;
      const matchesSplit = splitFilter === 'All' || exp.splitMethod === splitFilter;
      const matchesSearch = !q ||
        exp.title.toLowerCase().includes(q) ||
        (exp.description || '').toLowerCase().includes(q) ||
        (payer && payer.name.toLowerCase().includes(q));
      return matchesCat && matchesSplit && matchesSearch;
    });

    const filteredTotal = filtered.reduce(function (acc, e) { return acc + Number(e.amount); }, 0);

    let html = '<div class="card">';
    html +=
      '<div class="card-header">' +
      '<div class="card-title-group"><h3>Expense History</h3><p>' +
      (ctx.historyFilters.allGroups ? 'Showing expenses across all groups' : 'All recorded expenses in ' + esc(group.name)) +
      ' · Total: <strong>' + Calc.formatINR(filteredTotal, sym, dec) + '</strong> (' + filtered.length + ' items)</p></div>' +
      '<button class="btn btn-primary btn-sm" data-nav="add-expense">' + Icons.icon('plus', 15) + ' Add Expense</button>' +
      '</div>';

    // Toolbar
    html +=
      '<div class="table-toolbar">' +
      '<div class="search-box">' + Icons.icon('search', 16) +
      '<input type="text" id="historySearchInput" placeholder="Search expense, note, or payer..." value="' + esc(ctx.historyFilters.search) + '" />' +
      '</div>' +
      '<div class="filter-controls">' +
      '<select id="historyCategoryFilter" class="form-control" style="width:auto;padding:8px 12px;">' +
      ['All', 'Food', 'Travel', 'Rent', 'Shopping', 'Utilities', 'Other'].map(function (c) {
        return '<option value="' + c + '"' + (catFilter === c ? ' selected' : '') + '>' + (c === 'All' ? 'All Categories' : c) + '</option>';
      }).join('') +
      '</select>' +
      '<select id="historySplitFilter" class="form-control" style="width:auto;padding:8px 12px;">' +
      '<option value="All"' + (splitFilter === 'All' ? ' selected' : '') + '>All Split Methods</option>' +
      '<option value="equal"' + (splitFilter === 'equal' ? ' selected' : '') + '>Equal Split</option>' +
      '<option value="custom"' + (splitFilter === 'custom' ? ' selected' : '') + '>Custom Split</option>' +
      '<option value="percentage"' + (splitFilter === 'percentage' ? ' selected' : '') + '>Percentage Split</option>' +
      '</select>' +
      '<label style="display:inline-flex;align-items:center;gap:6px;font-size:0.83rem;font-weight:600;cursor:pointer;padding:6px 10px;background:var(--lavender-50);border:1px solid var(--border-subtle);border-radius:8px;">' +
      '<input type="checkbox" id="historyAllGroupsToggle"' + (ctx.historyFilters.allGroups ? ' checked' : '') + ' style="accent-color:var(--purple-700);"/> All Groups' +
      '</label>' +
      '</div></div>';

    if (filtered.length === 0) {
      html +=
        '<div class="empty-state">' +
        '<div class="empty-state-icon">' + Icons.icon('receipt', 24) + '</div>' +
        '<h4>' + (baseExpenses.length === 0 ? 'No expenses added yet' : 'No matching expenses found') + '</h4>' +
        '<p>' + (baseExpenses.length === 0 ? 'Add a shared bill to see it listed here with full split details.' : 'Try clearing your search query or changing the category filter.') + '</p>' +
        (baseExpenses.length === 0
          ? '<button class="btn btn-primary btn-sm mt-4" data-nav="add-expense">' + Icons.icon('plus', 15) + ' Add First Expense</button>'
          : '<button class="btn btn-outline btn-sm mt-4" data-action="clear-history-filters">Reset Filters</button>') +
        '</div>';
    } else {
      html += '<div class="table-responsive"><table class="data-table">' +
        '<thead><tr><th>Expense</th><th>Category</th><th>Paid By</th><th>Date</th><th>Split Method</th><th>Amount</th><th>Actions</th></tr></thead><tbody>';

      filtered.forEach(function (exp) {
        const grp = state.groups.find(function (g) { return g.id === exp.groupId; });
        const payer = grp && grp.members.find(function (m) { return m.id === exp.paidBy; });
        const splitLabel = exp.splitMethod === 'equal' ? 'Equal' : (exp.splitMethod === 'custom' ? 'Custom' : 'Percentage');

        html +=
          '<tr>' +
          '<td>' +
          '<div style="font-weight:700;color:var(--purple-950);">' + esc(exp.title) + '</div>' +
          (exp.description ? '<div class="text-muted" style="font-size:0.77rem;max-width:260px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(exp.description) + '</div>' : '') +
          (ctx.historyFilters.allGroups && grp ? '<span class="badge badge-neutral" style="margin-top:4px;font-size:0.68rem;">' + esc(grp.name) + '</span>' : '') +
          '</td>' +
          '<td>' + categoryBadge(exp.category) + '</td>' +
          '<td><div style="display:flex;align-items:center;gap:8px;"><div class="avatar avatar-sm" style="width:26px;height:26px;font-size:0.66rem;">' + esc(initials(payer ? payer.name : '?')) + '</div>' + esc(payer ? payer.name : 'Unknown') + '</div></td>' +
          '<td>' + formatDate(exp.date) + '</td>' +
          '<td><span class="badge badge-purple">' + splitLabel + '</span></td>' +
          '<td style="font-weight:800;color:var(--purple-950);">' + Calc.formatINR(exp.amount, sym, dec) + '</td>' +
          '<td><div class="table-actions">' +
          '<button class="btn btn-outline btn-sm btn-icon" data-action="view-expense" data-id="' + exp.id + '" title="View Details">' + Icons.icon('eye', 14) + '</button>' +
          '<button class="btn btn-outline btn-sm btn-icon" data-action="edit-expense" data-id="' + exp.id + '" title="Edit Expense">' + Icons.icon('pencil', 14) + '</button>' +
          '<button class="btn btn-danger-soft btn-sm btn-icon" data-action="delete-expense" data-id="' + exp.id + '" title="Delete Expense">' + Icons.icon('trash-2', 14) + '</button>' +
          '</div></td>' +
          '</tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</div>';

    return html;
  }

  /* --------------------------------------------------------------------------
     6. Reports & Export View
     -------------------------------------------------------------------------- */
  function renderReports(ctx) {
    const Store = global.SplitSmart.Store;
    const Calc = global.SplitSmart.Calc;
    const Icons = global.SplitSmart.Icons;
    const state = Store.getState();
    const sym = state.settings.currencySymbol || '₹';
    const dec = state.settings.showDecimals !== false;
    const group = Store.getActiveGroup();

    if (!group) {
      return noGroupsEmptyState('No group selected for reporting', 'Create a group to generate downloadable PDF and CSV expense summaries.');
    }

    const expenses = Store.getGroupExpenses(group.id);
    const settlements = Store.getGroupSettlements(group.id);
    const balances = Calc.computeGroupBalances(group, expenses, settlements);
    const simplified = Calc.minimizeTransactions(balances);
    const categories = Calc.aggregateByCategory(expenses);

    let html = '';

    // Export Action Banner
    html +=
      '<div class="card mb-4" style="background:linear-gradient(135deg,#FFFFFF 0%,#F5F3FF 100%);border:1.5px solid var(--lavender-300);">' +
      '<div class="flex-between">' +
      '<div>' +
      '<span class="badge badge-purple mb-4" style="margin-bottom:8px;">Professional Export Ready</span>' +
      '<h3 style="font-size:1.18rem;font-weight:800;color:var(--purple-950);">Expense Summary — ' + esc(group.name) + '</h3>' +
      '<p class="text-muted" style="font-size:0.86rem;">Includes group details, members, total spending, individual shares, payments, pending balances & transaction ledger.</p>' +
      '</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
      '<button class="btn btn-primary" data-action="export-pdf">' + Icons.icon('download', 17) + ' Download PDF</button>' +
      '<button class="btn btn-secondary" data-action="export-csv">' + Icons.icon('file-spreadsheet', 17) + ' Export CSV</button>' +
      '<button class="btn btn-outline" data-action="print-report">' + Icons.icon('printer', 17) + ' Print Summary</button>' +
      '</div>' +
      '</div>' +
      '</div>';

    // Live Report Preview Card
    html += '<div class="card">';
    html +=
      '<div class="flex-between" style="padding-bottom:16px;border-bottom:2px solid var(--lavender-200);margin-bottom:20px;">' +
      '<div>' +
      '<h3 style="font-size:1.1rem;font-weight:800;color:var(--purple-950);">Report Preview</h3>' +
      '<p class="text-muted" style="font-size:0.83rem;">Group: <strong>' + esc(group.name) + '</strong> (' + esc(group.type) + ') · ' + group.members.length + ' Members · Generated ' + new Date().toLocaleDateString('en-IN') + '</p>' +
      '</div>' +
      '<div style="text-align:right;">' +
      '<div class="text-muted" style="font-size:0.75rem;font-weight:700;">TOTAL EXPENSES</div>' +
      '<div style="font-size:1.45rem;font-weight:800;color:var(--purple-800);">' + Calc.formatINR(balances.totalExpenses, sym, dec) + '</div>' +
      '</div>' +
      '</div>';

    // Member Summary inside Preview
    html += '<h4 style="font-size:0.92rem;font-weight:700;color:var(--purple-900);margin-bottom:10px;">1. Member Payments, Shares & Pending Balances</h4>';
    html += '<div class="table-responsive mb-4"><table class="data-table">' +
      '<thead><tr><th>Member</th><th>Payments Made</th><th>Total Share</th><th>Pending Balance</th><th>Settlement Status</th></tr></thead><tbody>';
    balances.members.forEach(function (b) {
      const cls = b.netPaise > 1 ? 'text-positive' : (b.netPaise < -1 ? 'text-negative' : 'text-muted');
      const status = b.netPaise > 1 ? 'Is Owed' : (b.netPaise < -1 ? 'Owes' : 'Settled Up');
      html +=
        '<tr>' +
        '<td><strong>' + esc(b.member.name) + '</strong></td>' +
        '<td>' + Calc.formatINR(b.paid, sym, dec) + '</td>' +
        '<td>' + Calc.formatINR(b.share, sym, dec) + '</td>' +
        '<td class="' + cls + '">' + (b.netPaise > 1 ? '+' : '') + Calc.formatINR(b.netBalance, sym, dec) + '</td>' +
        '<td>' + status + '</td>' +
        '</tr>';
    });
    html += '</tbody></table></div>';

    // Settlements & Category Breakdown side by side
    html += '<div class="two-col-grid" style="margin-bottom:20px;">';
    html += '<div><h4 style="font-size:0.92rem;font-weight:700;color:var(--purple-900);margin-bottom:10px;">2. Pending Settlements (' + simplified.length + ')</h4>';
    if (simplified.length === 0) {
      html += '<p class="text-positive" style="font-size:0.86rem;">All balances are settled! Zero pending payments.</p>';
    } else {
      html += '<div class="list-stack">';
      simplified.forEach(function (tx) {
        html += '<div class="tx-item"><span><strong>' + esc(tx.fromName) + '</strong> → <strong>' + esc(tx.toName) + '</strong></span><strong style="color:var(--purple-800);">' + Calc.formatINR(tx.amount, sym, dec) + '</strong></div>';
      });
      html += '</div>';
    }
    html += '</div>';

    html += '<div><h4 style="font-size:0.92rem;font-weight:700;color:var(--purple-900);margin-bottom:10px;">3. Spending by Category</h4>';
    if (categories.length === 0) {
      html += '<p class="text-muted" style="font-size:0.86rem;">No category spending yet.</p>';
    } else {
      html += '<div class="list-stack">';
      categories.forEach(function (c) {
        html += '<div class="tx-item"><span>' + categoryBadge(c.category) + '</span><span><strong>' + Calc.formatINR(c.total, sym, dec) + '</strong> <span class="text-muted">(' + c.percentage.toFixed(1) + '%)</span></span></div>';
      });
      html += '</div>';
    }
    html += '</div></div>';

    // Transactions Summary
    html += '<h4 style="font-size:0.92rem;font-weight:700;color:var(--purple-900);margin-bottom:10px;">4. Expense Ledger (' + expenses.length + ' Transactions)</h4>';
    if (expenses.length === 0) {
      html += '<p class="text-muted" style="font-size:0.86rem;">No expenses recorded in this group.</p>';
    } else {
      html += '<div class="table-responsive"><table class="data-table">' +
        '<thead><tr><th>Date</th><th>Title</th><th>Category</th><th>Paid By</th><th>Split</th><th>Amount</th></tr></thead><tbody>';
      expenses.forEach(function (e) {
        const payer = group.members.find(function (m) { return m.id === e.paidBy; });
        html += '<tr><td>' + formatDate(e.date) + '</td><td><strong>' + esc(e.title) + '</strong></td><td>' + categoryBadge(e.category) + '</td><td>' + esc(payer ? payer.name : 'Unknown') + '</td><td style="text-transform:capitalize;">' + esc(e.splitMethod) + '</td><td><strong>' + Calc.formatINR(e.amount, sym, dec) + '</strong></td></tr>';
      });
      html += '</tbody></table></div>';
    }

    html += '</div>';
    return html;
  }

  /* --------------------------------------------------------------------------
     7. Settings View
     -------------------------------------------------------------------------- */
  function renderSettings(ctx) {
    const Store = global.SplitSmart.Store;
    const Icons = global.SplitSmart.Icons;
    const state = Store.getState();
    const activeGroup = Store.getActiveGroup();

    let html = '<div class="two-col-grid">';

    // Preferences Card
    html += '<div class="card">';
    html += '<div class="card-header"><div class="card-title-group"><h3>Application Preferences</h3><p>Customize currency formatting and active profile identity.</p></div></div>';
    html += '<form id="settingsForm"><div class="form-grid">';

    html +=
      '<div class="form-group">' +
      '<label class="form-label" for="settingUserName">Display Name</label>' +
      '<input type="text" id="settingUserName" class="form-control" value="' + esc(state.settings.userName || 'Aarav') + '" />' +
      '</div>';

    html +=
      '<div class="form-group">' +
      '<label class="form-label" for="settingCurrency">Currency Symbol</label>' +
      '<select id="settingCurrency" class="form-control">' +
      '<option value="₹"' + (state.settings.currencySymbol === '₹' ? ' selected' : '') + '>₹ (INR - Indian Rupee)</option>' +
      '<option value="$"' + (state.settings.currencySymbol === '$' ? ' selected' : '') + '>$ (USD - US Dollar)</option>' +
      '<option value="€"' + (state.settings.currencySymbol === '€' ? ' selected' : '') + '>€ (EUR - Euro)</option>' +
      '<option value="£"' + (state.settings.currencySymbol === '£' ? ' selected' : '') + '>£ (GBP - British Pound)</option>' +
      '</select>' +
      '</div>';

    html +=
      '<div class="form-group full-width">' +
      '<label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-size:0.88rem;font-weight:600;">' +
      '<input type="checkbox" id="settingDecimals"' + (state.settings.showDecimals !== false ? ' checked' : '') + ' style="width:17px;height:17px;accent-color:var(--purple-700);" />' +
      'Always show 2 decimal places (e.g. ₹1,250.00)' +
      '</label>' +
      '</div>';

    if (activeGroup) {
      html +=
        '<div class="form-group full-width">' +
        '<label class="form-label" for="settingActiveYou">Who are you in "' + esc(activeGroup.name) + '"?</label>' +
        '<select id="settingActiveYou" class="form-control">' +
        activeGroup.members.map(function (m) {
          return '<option value="' + m.id + '"' + (m.id === activeGroup.currentUserId ? ' selected' : '') + '>' + esc(m.name) + '</option>';
        }).join('') +
        '</select>' +
        '<span class="form-hint">Determines "Your Paid Amount", "Your Share", and "You Owe / You Are Owed" on the Dashboard.</span>' +
        '</div>';
    }

    html += '</div><div class="mt-4"><button type="submit" class="btn btn-primary">' + Icons.icon('check', 16) + ' Save Settings</button></div></form></div>';

    // Data & Storage Management Card
    html += '<div class="card">';
    html += '<div class="card-header"><div class="card-title-group"><h3>Data & LocalStorage Backup</h3><p>All data persists automatically in your browser\'s localStorage.</p></div></div>';
    html +=
      '<div style="background:var(--lavender-50);border:1px solid var(--border-subtle);border-radius:12px;padding:14px;margin-bottom:18px;font-size:0.85rem;">' +
      '<div><strong>Stored Groups:</strong> ' + state.groups.length + '</div>' +
      '<div><strong>Stored Expenses:</strong> ' + state.expenses.length + '</div>' +
      '<div><strong>Stored Settlements:</strong> ' + state.settlements.length + '</div>' +
      '</div>';

    html += '<div class="list-stack">';
    html += '<button type="button" class="btn btn-secondary" data-action="export-json-backup">' + Icons.icon('download', 16) + ' Download JSON Backup</button>';
    html += '<label class="btn btn-outline" style="cursor:pointer;">' + Icons.icon('upload', 16) + ' Restore from JSON Backup<input type="file" id="importJsonInput" accept="application/json,.json" style="display:none;" /></label>';
    html += '<button type="button" class="btn btn-outline" data-action="reset-sample-data">' + Icons.icon('rotate-ccw', 16) + ' Reset to Sample Data</button>';
    html += '<button type="button" class="btn btn-danger-soft" data-action="clear-all-data">' + Icons.icon('trash-2', 16) + ' Clear All Data (Test Empty States)</button>';
    html += '</div></div>';

    html += '</div>';
    return html;
  }

  global.SplitSmart = global.SplitSmart || {};
  global.SplitSmart.Views = {
    CATEGORY_META: CATEGORY_META,
    esc: esc,
    initials: initials,
    formatDate: formatDate,
    categoryBadge: categoryBadge,
    renderDashboard: renderDashboard,
    renderGroups: renderGroups,
    renderAddExpense: renderAddExpense,
    renderBalances: renderBalances,
    renderHistory: renderHistory,
    renderReports: renderReports,
    renderSettings: renderSettings
  };
})(window);
