/* ==========================================================================
   SplitSmart Main Application Controller
   ========================================================================== */

(function (global) {
  'use strict';

  const Store = global.SplitSmart.Store;
  const Calc = global.SplitSmart.Calc;
  const Charts = global.SplitSmart.Charts;
  const Export = global.SplitSmart.Export;
  const Views = global.SplitSmart.Views;
  const Icons = global.SplitSmart.Icons;

  const VIEW_META = {
    dashboard: { title: 'Dashboard', subtitle: 'Overview of shared spending, balances & analytics' },
    groups: { title: 'My Groups', subtitle: 'Manage expense groups, roommates, trips & members' },
    'add-expense': { title: 'Add Expense', subtitle: 'Record a shared bill and calculate fair splits' },
    balances: { title: 'Balances & Settlements', subtitle: 'Track who owes whom and settle up in fewer steps' },
    history: { title: 'Expense History', subtitle: 'Search, filter, inspect, edit or delete past bills' },
    reports: { title: 'Reports & Export', subtitle: 'Download clean PDF & CSV summaries for your group' },
    settings: { title: 'Settings', subtitle: 'Preferences, identity, backup & sample data controls' }
  };

  let currentView = 'dashboard';
  let editingExpenseId = null;

  const historyFilters = {
    search: '',
    category: 'All',
    splitMethod: 'All',
    allGroups: false
  };

  let expenseDraft = createEmptyExpenseDraft();

  function todayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function createEmptyExpenseDraft(groupId) {
    const state = Store.getState();
    const g = (groupId && state.groups.find(function (x) { return x.id === groupId; })) || Store.getActiveGroup();
    const memberIds = g ? g.members.map(function (m) { return m.id; }) : [];
    const paidBy = g ? (g.currentUserId || memberIds[0] || '') : '';
    return {
      groupId: g ? g.id : '',
      title: '',
      amount: '',
      paidBy: paidBy,
      category: 'Food',
      date: todayISO(),
      description: '',
      splitMethod: 'equal',
      participants: memberIds.slice(),
      customInputs: {},
      pctInputs: {}
    };
  }

  /* --------------------------------------------------------------------------
     Toast & Modal Helpers
     -------------------------------------------------------------------------- */
  function showToast(message, type) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast ' + (type === 'error' ? 'toast-error' : (type === 'success' ? 'toast-success' : ''));
    const ic = type === 'error' ? 'alert-circle' : 'check-circle';
    toast.innerHTML = Icons.icon(ic, 18) + '<span>' + Views.esc(message) + '</span>';
    container.appendChild(toast);
    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 180ms ease';
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 200);
    }, 3200);
  }

  function openModal(title, bodyHtml, footerHtml) {
    const backdrop = document.getElementById('appModal');
    const titleEl = document.getElementById('modalTitle');
    const bodyEl = document.getElementById('modalBody');
    const footerEl = document.getElementById('modalFooter');
    if (!backdrop) return;
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    footerEl.innerHTML = footerHtml || '';
    backdrop.classList.add('open');
    Icons.hydrate(backdrop);
  }

  function closeModal() {
    const backdrop = document.getElementById('appModal');
    if (backdrop) backdrop.classList.remove('open');
  }

  function confirmAction(title, message, confirmLabel, isDanger, onConfirm) {
    openModal(
      title,
      '<p style="color:var(--text-secondary);font-size:0.93rem;line-height:1.55;">' + Views.esc(message) + '</p>',
      '<button type="button" class="btn btn-outline" id="modalCancelBtn">Cancel</button>' +
      '<button type="button" class="btn ' + (isDanger ? 'btn-danger' : 'btn-primary') + '" id="modalConfirmBtn">' + Views.esc(confirmLabel || 'Confirm') + '</button>'
    );
    document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
    document.getElementById('modalConfirmBtn').addEventListener('click', function () {
      closeModal();
      onConfirm();
    });
  }

  /* --------------------------------------------------------------------------
     Shell & Navigation Rendering
     -------------------------------------------------------------------------- */
  function syncSidebarShell() {
    const state = Store.getState();
    const activeGroup = Store.getActiveGroup();

    // Update Group Switcher dropdown
    const groupSelect = document.getElementById('sidebarGroupSelect');
    if (groupSelect) {
      if (state.groups.length === 0) {
        groupSelect.innerHTML = '<option value="">No groups created</option>';
        groupSelect.disabled = true;
      } else {
        groupSelect.disabled = false;
        groupSelect.innerHTML = state.groups.map(function (g) {
          return '<option value="' + g.id + '"' + (activeGroup && activeGroup.id === g.id ? ' selected' : '') + '>' +
            Views.esc(g.name) + ' (' + g.members.length + ')</option>';
        }).join('');
      }
    }

    // Update nav active states & pending settlements badge
    document.querySelectorAll('.nav-item[data-nav]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-nav') === currentView);
    });

    const balBadge = document.getElementById('navBalancesBadge');
    if (balBadge) {
      if (activeGroup) {
        const bal = Calc.computeGroupBalances(
          activeGroup,
          Store.getGroupExpenses(activeGroup.id),
          Store.getGroupSettlements(activeGroup.id)
        );
        const pending = Calc.minimizeTransactions(bal).length;
        balBadge.textContent = pending;
        balBadge.style.display = pending > 0 ? 'inline-block' : 'none';
      } else {
        balBadge.style.display = 'none';
      }
    }

    // Update Sidebar User Chip
    const chipAvatar = document.getElementById('sidebarUserAvatar');
    const chipName = document.getElementById('sidebarUserName');
    const chipRole = document.getElementById('sidebarUserRole');
    if (chipAvatar && chipName && chipRole) {
      let displayName = state.settings.userName || 'Aarav';
      if (activeGroup) {
        const you = activeGroup.members.find(function (m) { return m.id === activeGroup.currentUserId; });
        if (you) displayName = you.name;
      }
      chipAvatar.textContent = Views.initials(displayName);
      chipName.textContent = displayName;
      chipRole.textContent = activeGroup ? activeGroup.name : 'No active group';
    }

    // Update Topbar Heading
    const meta = VIEW_META[currentView] || VIEW_META.dashboard;
    const headingTitle = document.getElementById('pageTitle');
    const headingSub = document.getElementById('pageSubtitle');
    if (headingTitle) headingTitle.textContent = currentView === 'add-expense' && editingExpenseId ? 'Edit Expense' : meta.title;
    if (headingSub) headingSub.textContent = meta.subtitle;
  }

  function navigateTo(viewName) {
    if (!VIEW_META[viewName]) return;
    if (viewName === 'add-expense' && !editingExpenseId) {
      const activeGroup = Store.getActiveGroup();
      if (!expenseDraft.groupId || (activeGroup && expenseDraft.groupId !== activeGroup.id)) {
        expenseDraft = createEmptyExpenseDraft(activeGroup ? activeGroup.id : null);
      }
    }
    currentView = viewName;
    closeMobileSidebar();
    renderApp();
  }

  function renderApp() {
    syncSidebarShell();
    const contentEl = document.getElementById('mainContent');
    if (!contentEl) return;

    const ctx = {
      editingExpenseId: editingExpenseId,
      expenseDraft: expenseDraft,
      historyFilters: historyFilters
    };

    let html = '';
    switch (currentView) {
      case 'dashboard':
        html = Views.renderDashboard(ctx);
        break;
      case 'groups':
        html = Views.renderGroups(ctx);
        break;
      case 'add-expense':
        html = Views.renderAddExpense(ctx);
        break;
      case 'balances':
        html = Views.renderBalances(ctx);
        break;
      case 'history':
        html = Views.renderHistory(ctx);
        break;
      case 'reports':
        html = Views.renderReports(ctx);
        break;
      case 'settings':
        html = Views.renderSettings(ctx);
        break;
      default:
        html = Views.renderDashboard(ctx);
    }

    contentEl.innerHTML = html;
    Icons.hydrate(contentEl);
    afterRenderView();
  }

  function afterRenderView() {
    const state = Store.getState();
    const sym = state.settings.currencySymbol || '₹';
    const activeGroup = Store.getActiveGroup();

    if (currentView === 'dashboard' && activeGroup) {
      const exps = Store.getGroupExpenses(activeGroup.id);
      const monthly = Calc.aggregateMonthlyExpenses(exps, 6);
      const categories = Calc.aggregateByCategory(exps);
      Charts.renderMonthlyBarChart(document.getElementById('monthlyChartContainer'), monthly, sym);
      Charts.renderCategoryPieChart(document.getElementById('categoryChartContainer'), categories, sym);
    }

    if (currentView === 'add-expense' && state.groups.length > 0) {
      bindExpenseFormEvents();
      renderParticipantsAndSplit();
    }

    if (currentView === 'groups') {
      const quickForm = document.getElementById('quickAddMemberForm');
      if (quickForm) {
        quickForm.addEventListener('submit', function (e) {
          e.preventDefault();
          const input = document.getElementById('quickMemberName');
          const name = (input.value || '').trim();
          if (!name) {
            showToast('Please enter a member name.', 'error');
            return;
          }
          const grp = Store.getActiveGroup();
          if (!grp) return;
          Store.addMember(grp.id, name);
          showToast(name + ' added to ' + grp.name + '!', 'success');
          renderApp();
        });
      }
    }

    if (currentView === 'history') {
      bindHistoryFilterEvents();
    }

    if (currentView === 'settings') {
      bindSettingsEvents();
    }
  }

  /* --------------------------------------------------------------------------
     Smart Split Calculator Live Logic (Add / Edit Expense)
     -------------------------------------------------------------------------- */
  function computeDraftSplitResult() {
    const amount = Number(expenseDraft.amount) || 0;
    const pids = expenseDraft.participants;

    if (expenseDraft.splitMethod === 'equal') {
      return Calc.calculateEqualSplit(amount, pids);
    }
    if (expenseDraft.splitMethod === 'custom') {
      return Calc.calculateCustomSplit(amount, pids, expenseDraft.customInputs);
    }
    return Calc.calculatePercentageSplit(amount, pids, expenseDraft.pctInputs);
  }

  function renderParticipantsAndSplit() {
    const state = Store.getState();
    const group = state.groups.find(function (g) { return g.id === expenseDraft.groupId; });
    const listEl = document.getElementById('participantsContainer');
    if (!group || !listEl) return;

    const sym = state.settings.currencySymbol || '₹';
    const splitRes = computeDraftSplitResult();

    let rowsHtml = '';
    group.members.forEach(function (m) {
      const isSelected = expenseDraft.participants.indexOf(m.id) !== -1;
      const computedShare = isSelected && splitRes.shares[m.id] != null ? splitRes.shares[m.id] : 0;

      let controlHtml = '';
      if (!isSelected) {
        controlHtml = '<span class="text-muted" style="font-size:0.8rem;">Not included</span>';
      } else if (expenseDraft.splitMethod === 'equal') {
        controlHtml = '<span class="split-computed-amount">' + Calc.formatINR(computedShare, sym) + '</span>';
      } else if (expenseDraft.splitMethod === 'custom') {
        const val = expenseDraft.customInputs[m.id] !== undefined ? expenseDraft.customInputs[m.id] : '';
        controlHtml =
          '<div class="participant-share-control">' +
          '<div class="split-input-wrap">' +
          '<input type="number" step="0.01" min="0" class="custom-split-input" data-member="' + m.id + '" value="' + Views.esc(val) + '" placeholder="0.00" />' +
          '<span class="split-input-unit">₹</span>' +
          '</div>' +
          '</div>';
      } else {
        const pctVal = expenseDraft.pctInputs[m.id] !== undefined ? expenseDraft.pctInputs[m.id] : '';
        controlHtml =
          '<div class="participant-share-control">' +
          '<div class="split-input-wrap">' +
          '<input type="number" step="0.1" min="0" max="100" class="pct-split-input" data-member="' + m.id + '" value="' + Views.esc(pctVal) + '" placeholder="0" />' +
          '<span class="split-input-unit">%</span>' +
          '</div>' +
          '<span class="split-computed-amount" data-pct-amount="' + m.id + '">' + Calc.formatINR(computedShare, sym) + '</span>' +
          '</div>';
      }

      rowsHtml +=
        '<div class="participant-row ' + (isSelected ? 'selected' : '') + '">' +
        '<label class="participant-check">' +
        '<input type="checkbox" class="participant-checkbox" value="' + m.id + '"' + (isSelected ? ' checked' : '') + ' />' +
        '<div class="avatar avatar-sm">' + Views.esc(Views.initials(m.name)) + '</div>' +
        '<span class="participant-name">' + Views.esc(m.name) + '</span>' +
        '</label>' +
        controlHtml +
        '</div>';
    });

    listEl.innerHTML = rowsHtml;

    // Bind participant checkbox toggles
    listEl.querySelectorAll('.participant-checkbox').forEach(function (cb) {
      cb.addEventListener('change', function () {
        const id = cb.value;
        if (cb.checked) {
          if (expenseDraft.participants.indexOf(id) === -1) expenseDraft.participants.push(id);
        } else {
          expenseDraft.participants = expenseDraft.participants.filter(function (x) { return x !== id; });
        }
        renderParticipantsAndSplit();
      });
    });

    // Bind custom input without losing focus
    listEl.querySelectorAll('.custom-split-input').forEach(function (inp) {
      inp.addEventListener('input', function () {
        const id = inp.getAttribute('data-member');
        expenseDraft.customInputs[id] = inp.value;
        updateSplitValidationAndPreview();
      });
    });

    // Bind percentage input without losing focus
    listEl.querySelectorAll('.pct-split-input').forEach(function (inp) {
      inp.addEventListener('input', function () {
        const id = inp.getAttribute('data-member');
        expenseDraft.pctInputs[id] = inp.value;
        updateSplitValidationAndPreview();
      });
    });

    updateSplitValidationAndPreview();
  }

  function updateSplitValidationAndPreview() {
    const state = Store.getState();
    const sym = state.settings.currencySymbol || '₹';
    const group = state.groups.find(function (g) { return g.id === expenseDraft.groupId; });
    if (!group) return;

    const amount = Number(expenseDraft.amount) || 0;
    const splitRes = computeDraftSplitResult();

    // Update computed ₹ amounts next to percentage inputs
    if (expenseDraft.splitMethod === 'percentage') {
      expenseDraft.participants.forEach(function (id) {
        const span = document.querySelector('[data-pct-amount="' + id + '"]');
        if (span) {
          span.textContent = Calc.formatINR(splitRes.shares[id] || 0, sym);
        }
      });
    }

    // Update Validation Banner
    const valEl = document.getElementById('splitValidationContainer');
    if (valEl) {
      if (expenseDraft.participants.length === 0) {
        valEl.innerHTML = '<div class="split-validation-banner invalid"><span>Select at least 1 participant to split this expense.</span></div>';
      } else if (amount <= 0) {
        valEl.innerHTML = '<div class="split-validation-banner invalid"><span>Enter a valid total amount greater than 0 to preview shares.</span></div>';
      } else if (expenseDraft.splitMethod === 'equal') {
        valEl.innerHTML = '<div class="split-validation-banner valid"><span>Equal split matched: ' + Calc.formatINR(amount, sym) + ' across ' + expenseDraft.participants.length + ' member(s).</span><span>' + Icons.icon('check-circle', 16) + '</span></div>';
      } else if (expenseDraft.splitMethod === 'custom') {
        if (splitRes.valid) {
          valEl.innerHTML = '<div class="split-validation-banner valid"><span>Custom amounts match total (' + Calc.formatINR(amount, sym) + ').</span><span>' + Icons.icon('check-circle', 16) + '</span></div>';
        } else {
          valEl.innerHTML = '<div class="split-validation-banner invalid"><span>' + Views.esc(splitRes.error) + '</span><span>Allocated: ' + Calc.formatINR(splitRes.sum || 0, sym) + '</span></div>';
        }
      } else {
        if (splitRes.valid) {
          valEl.innerHTML = '<div class="split-validation-banner valid"><span>Percentages total 100.0% (' + Calc.formatINR(amount, sym) + ').</span><span>' + Icons.icon('check-circle', 16) + '</span></div>';
        } else {
          valEl.innerHTML = '<div class="split-validation-banner invalid"><span>' + Views.esc(splitRes.error) + '</span><span>Total: ' + (splitRes.sumPct || 0).toFixed(1) + '%</span></div>';
        }
      }
    }

    // Update Right-Column Live Split Preview
    const previewEl = document.getElementById('liveSplitPreview');
    if (previewEl) {
      const payer = group.members.find(function (m) { return m.id === expenseDraft.paidBy; });
      let pHtml =
        '<div style="background:var(--white);border-radius:12px;padding:14px;border:1px solid var(--border-subtle);margin-bottom:14px;">' +
        '<div class="text-muted" style="font-size:0.74rem;font-weight:700;">TOTAL BILL AMOUNT</div>' +
        '<div style="font-size:1.55rem;font-weight:800;color:var(--purple-950);margin:2px 0;">' + Calc.formatINR(amount, sym) + '</div>' +
        '<div class="text-muted" style="font-size:0.8rem;">Paid by <strong>' + Views.esc(payer ? payer.name : '—') + '</strong> · ' + Views.esc(expenseDraft.category) + '</div>' +
        '</div>';

      pHtml += '<div style="font-size:0.76rem;font-weight:700;color:var(--purple-800);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px;">Participant Breakdown</div>';
      if (expenseDraft.participants.length === 0) {
        pHtml += '<p class="text-muted" style="font-size:0.84rem;">No participants selected.</p>';
      } else {
        expenseDraft.participants.forEach(function (id) {
          const m = group.members.find(function (x) { return x.id === id; });
          if (!m) return;
          const shareAmt = splitRes.shares[id] || 0;
          const isPayer = id === expenseDraft.paidBy;
          pHtml +=
            '<div class="summary-row">' +
            '<span><strong>' + Views.esc(m.name) + '</strong>' + (isPayer ? ' <span class="badge badge-purple" style="font-size:0.65rem;padding:1px 6px;">Payer</span>' : '') + '</span>' +
            '<strong style="color:var(--purple-900);">' + Calc.formatINR(shareAmt, sym) + '</strong>' +
            '</div>';
        });
      }
      previewEl.innerHTML = pHtml;
    }
  }

  function bindExpenseFormEvents() {
    const groupSelect = document.getElementById('expGroup');
    const dateInput = document.getElementById('expDate');
    const titleInput = document.getElementById('expTitle');
    const amountInput = document.getElementById('expAmount');
    const paidBySelect = document.getElementById('expPaidBy');
    const descInput = document.getElementById('expDesc');
    const form = document.getElementById('expenseForm');

    if (groupSelect) {
      groupSelect.addEventListener('change', function () {
        const newGroupId = groupSelect.value;
        Store.setActiveGroup(newGroupId);
        const preservedTitle = expenseDraft.title;
        const preservedAmount = expenseDraft.amount;
        const preservedCategory = expenseDraft.category;
        const preservedDate = expenseDraft.date;
        const preservedDesc = expenseDraft.description;
        expenseDraft = createEmptyExpenseDraft(newGroupId);
        expenseDraft.title = preservedTitle;
        expenseDraft.amount = preservedAmount;
        expenseDraft.category = preservedCategory;
        expenseDraft.date = preservedDate;
        expenseDraft.description = preservedDesc;
        renderApp();
      });
    }

    if (dateInput) dateInput.addEventListener('change', function () { expenseDraft.date = dateInput.value; });
    if (titleInput) titleInput.addEventListener('input', function () { expenseDraft.title = titleInput.value; });
    if (descInput) descInput.addEventListener('input', function () { expenseDraft.description = descInput.value; });
    if (paidBySelect) {
      paidBySelect.addEventListener('change', function () {
        expenseDraft.paidBy = paidBySelect.value;
        updateSplitValidationAndPreview();
      });
    }
    if (amountInput) {
      amountInput.addEventListener('input', function () {
        expenseDraft.amount = amountInput.value;
        if (expenseDraft.splitMethod === 'equal') {
          renderParticipantsAndSplit();
        } else {
          updateSplitValidationAndPreview();
        }
      });
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const errTitle = document.getElementById('errExpTitle');
        const errAmount = document.getElementById('errExpAmount');
        const errDate = document.getElementById('errExpDate');
        errTitle.textContent = '';
        errAmount.textContent = '';
        errDate.textContent = '';
        titleInput.classList.remove('is-invalid');
        amountInput.classList.remove('is-invalid');
        dateInput.classList.remove('is-invalid');

        let hasErr = false;
        if (!(expenseDraft.title || '').trim()) {
          errTitle.textContent = 'Please enter an expense title.';
          titleInput.classList.add('is-invalid');
          hasErr = true;
        }
        const amt = Number(expenseDraft.amount);
        if (isNaN(amt) || amt <= 0) {
          errAmount.textContent = 'Enter a valid amount greater than 0.';
          amountInput.classList.add('is-invalid');
          hasErr = true;
        }
        if (!expenseDraft.date) {
          errDate.textContent = 'Please select a date.';
          dateInput.classList.add('is-invalid');
          hasErr = true;
        }

        const splitRes = computeDraftSplitResult();
        if (!splitRes.valid) {
          showToast(splitRes.error || 'Please check your split allocations.', 'error');
          hasErr = true;
        }
        if (hasErr) return;

        const splitInputs = expenseDraft.splitMethod === 'custom'
          ? expenseDraft.customInputs
          : (expenseDraft.splitMethod === 'percentage' ? expenseDraft.pctInputs : {});

        const payload = {
          groupId: expenseDraft.groupId,
          title: expenseDraft.title,
          amount: Calc.round2(amt),
          paidBy: expenseDraft.paidBy,
          category: expenseDraft.category,
          date: expenseDraft.date,
          description: expenseDraft.description,
          splitMethod: expenseDraft.splitMethod,
          participants: expenseDraft.participants,
          splitInputs: splitInputs,
          shares: splitRes.shares
        };

        if (editingExpenseId) {
          Store.updateExpense(editingExpenseId, payload);
          showToast('Expense updated and balances recalculated!', 'success');
          editingExpenseId = null;
          expenseDraft = createEmptyExpenseDraft(payload.groupId);
          navigateTo('history');
        } else {
          Store.addExpense(payload);
          showToast('Shared expense added successfully!', 'success');
          expenseDraft = createEmptyExpenseDraft(payload.groupId);
          navigateTo('dashboard');
        }
      });
    }
  }

  /* --------------------------------------------------------------------------
     History & Settings Bindings
     -------------------------------------------------------------------------- */
  function bindHistoryFilterEvents() {
    const searchEl = document.getElementById('historySearchInput');
    const catEl = document.getElementById('historyCategoryFilter');
    const splitEl = document.getElementById('historySplitFilter');
    const allGrpEl = document.getElementById('historyAllGroupsToggle');

    if (searchEl) {
      searchEl.addEventListener('input', function () {
        const pos = searchEl.selectionStart;
        historyFilters.search = searchEl.value;
        renderApp();
        const nextSearch = document.getElementById('historySearchInput');
        if (nextSearch) {
          nextSearch.focus();
          nextSearch.setSelectionRange(pos, pos);
        }
      });
    }
    if (catEl) {
      catEl.addEventListener('change', function () {
        historyFilters.category = catEl.value;
        renderApp();
      });
    }
    if (splitEl) {
      splitEl.addEventListener('change', function () {
        historyFilters.splitMethod = splitEl.value;
        renderApp();
      });
    }
    if (allGrpEl) {
      allGrpEl.addEventListener('change', function () {
        historyFilters.allGroups = allGrpEl.checked;
        renderApp();
      });
    }
  }

  function bindSettingsEvents() {
    const form = document.getElementById('settingsForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const userName = (document.getElementById('settingUserName').value || '').trim() || 'Aarav';
        const currencySymbol = document.getElementById('settingCurrency').value || '₹';
        const showDecimals = document.getElementById('settingDecimals').checked;
        Store.updateSettings({ userName: userName, currencySymbol: currencySymbol, showDecimals: showDecimals });

        const activeYouEl = document.getElementById('settingActiveYou');
        const activeGroup = Store.getActiveGroup();
        if (activeYouEl && activeGroup) {
          Store.updateGroup(activeGroup.id, { currentUserId: activeYouEl.value });
        }
        showToast('Settings saved!', 'success');
        renderApp();
      });
    }

    const importInput = document.getElementById('importJsonInput');
    if (importInput) {
      importInput.addEventListener('change', function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function (evt) {
          try {
            Store.importStateJSON(evt.target.result);
            showToast('Backup restored successfully!', 'success');
            renderApp();
          } catch (err) {
            showToast(err.message || 'Invalid JSON backup file.', 'error');
          }
        };
        reader.readAsText(file);
      });
    }
  }

  /* --------------------------------------------------------------------------
     Modals: Create / Edit Group, Expense Detail, Custom Settlement
     -------------------------------------------------------------------------- */
  function openGroupModal(groupToEdit) {
    const isEdit = Boolean(groupToEdit);
    const initialMembers = isEdit
      ? groupToEdit.members.map(function (m) { return { id: m.id, name: m.name }; })
      : [{ id: 'tmp_1', name: Store.getState().settings.userName || 'Aarav (You)' }, { id: 'tmp_2', name: '' }];

    let membersDraft = initialMembers.slice();
    let currentYouIdx = isEdit
      ? Math.max(0, groupToEdit.members.findIndex(function (m) { return m.id === groupToEdit.currentUserId; }))
      : 0;

    function renderGroupModalBody() {
      const types = ['Roommates', 'Trip', 'Friends', 'Family', 'Event', 'Other'];
      const curName = document.getElementById('gmName') ? document.getElementById('gmName').value : (isEdit ? groupToEdit.name : '');
      const curType = document.getElementById('gmType') ? document.getElementById('gmType').value : (isEdit ? groupToEdit.type : 'Roommates');
      const curDesc = document.getElementById('gmDesc') ? document.getElementById('gmDesc').value : (isEdit ? groupToEdit.description : '');

      const bodyHtml =
        '<div class="form-grid">' +
        '<div class="form-group">' +
        '<label class="form-label" for="gmName">Group Name<span class="required-star">*</span></label>' +
        '<input type="text" id="gmName" class="form-control" placeholder="e.g., Manali Trip, Flat 302..." value="' + Views.esc(curName) + '" />' +
        '</div>' +
        '<div class="form-group">' +
        '<label class="form-label" for="gmType">Category / Purpose</label>' +
        '<select id="gmType" class="form-control">' +
        types.map(function (t) { return '<option value="' + t + '"' + (t === curType ? ' selected' : '') + '>' + t + '</option>'; }).join('') +
        '</select>' +
        '</div>' +
        '<div class="form-group full-width">' +
        '<label class="form-label" for="gmDesc">Description</label>' +
        '<input type="text" id="gmDesc" class="form-control" placeholder="Short description of this group..." value="' + Views.esc(curDesc) + '" />' +
        '</div>' +
        '<div class="form-group full-width">' +
        '<div class="flex-between" style="margin-bottom:4px;">' +
        '<label class="form-label" style="margin:0;">Group Members (Min 2)<span class="required-star">*</span></label>' +
        '<button type="button" class="btn btn-secondary btn-sm" id="gmAddMemberBtn">' + Icons.icon('plus', 14) + ' Add Member</button>' +
        '</div>' +
        '<div id="gmMembersList" class="list-stack" style="gap:8px;">' +
        membersDraft.map(function (m, idx) {
          return '<div style="display:flex;align-items:center;gap:8px;">' +
            '<input type="radio" name="gmYouRadio" value="' + idx + '"' + (idx === currentYouIdx ? ' checked' : '') + ' title="Set as You" style="accent-color:var(--purple-700);" />' +
            '<input type="text" class="form-control gm-member-input" data-idx="' + idx + '" placeholder="Member ' + (idx + 1) + ' name" value="' + Views.esc(m.name) + '" />' +
            '<button type="button" class="btn btn-danger-soft btn-sm btn-icon gm-remove-member" data-idx="' + idx + '" title="Remove">' + Icons.icon('x', 14) + '</button>' +
            '</div>';
        }).join('') +
        '</div>' +
        '<span class="form-hint">Select the radio button next to your own name.</span>' +
        '</div>' +
        '</div>';

      const footerHtml =
        '<button type="button" class="btn btn-outline" id="gmCancelBtn">Cancel</button>' +
        '<button type="button" class="btn btn-primary" id="gmSaveBtn">' + (isEdit ? 'Save Group Changes' : 'Create Group') + '</button>';

      openModal(isEdit ? 'Edit Group & Members' : 'Create New Expense Group', bodyHtml, footerHtml);

      document.querySelectorAll('.gm-member-input').forEach(function (inp) {
        inp.addEventListener('input', function () {
          membersDraft[parseInt(inp.getAttribute('data-idx'), 10)].name = inp.value;
        });
      });

      document.querySelectorAll('input[name="gmYouRadio"]').forEach(function (radio) {
        radio.addEventListener('change', function () {
          currentYouIdx = parseInt(radio.value, 10);
        });
      });

      document.querySelectorAll('.gm-remove-member').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const idx = parseInt(btn.getAttribute('data-idx'), 10);
          if (membersDraft.length <= 2) {
            showToast('A group needs at least 2 members.', 'error');
            return;
          }
          const target = membersDraft[idx];
          if (isEdit && target.id && !target.id.startsWith('tmp_')) {
            const check = Store.canRemoveMember(groupToEdit.id, target.id);
            if (!check.ok) {
              showToast(check.reason, 'error');
              return;
            }
          }
          membersDraft.splice(idx, 1);
          if (currentYouIdx >= membersDraft.length) currentYouIdx = 0;
          renderGroupModalBody();
        });
      });

      document.getElementById('gmAddMemberBtn').addEventListener('click', function () {
        membersDraft.push({ id: 'tmp_' + Date.now(), name: '' });
        renderGroupModalBody();
      });

      document.getElementById('gmCancelBtn').addEventListener('click', closeModal);
      document.getElementById('gmSaveBtn').addEventListener('click', function () {
        const name = (document.getElementById('gmName').value || '').trim();
        const type = document.getElementById('gmType').value;
        const description = (document.getElementById('gmDesc').value || '').trim();
        const validMembers = membersDraft.map(function (m) {
          return { id: m.id, name: m.name.trim() };
        }).filter(function (m) { return Boolean(m.name); });

        if (!name) {
          showToast('Please enter a group name.', 'error');
          return;
        }
        if (validMembers.length < 2) {
          showToast('Please enter at least 2 member names.', 'error');
          return;
        }

        if (isEdit) {
          // Apply removals, renames, additions
          const existingIds = validMembers.map(function (m) { return m.id; });
          groupToEdit.members.forEach(function (oldM) {
            if (existingIds.indexOf(oldM.id) === -1) {
              Store.removeMember(groupToEdit.id, oldM.id);
            }
          });
          validMembers.forEach(function (m) {
            if (m.id && !m.id.startsWith('tmp_')) {
              const orig = groupToEdit.members.find(function (x) { return x.id === m.id; });
              if (orig && orig.name !== m.name) Store.renameMember(groupToEdit.id, m.id, m.name);
            } else {
              const added = Store.addMember(groupToEdit.id, m.name);
              m.id = added.id;
            }
          });
          const chosenYou = validMembers[currentYouIdx] || validMembers[0];
          Store.updateGroup(groupToEdit.id, {
            name: name,
            type: type,
            description: description,
            currentUserId: chosenYou.id
          });
          showToast('Group "' + name + '" updated!', 'success');
        } else {
          Store.createGroup({
            name: name,
            type: type,
            description: description,
            members: validMembers.map(function (m) { return m.name; }),
            currentUserIndex: currentYouIdx
          });
          showToast('Group "' + name + '" created!', 'success');
        }

        closeModal();
        expenseDraft = createEmptyExpenseDraft();
        renderApp();
      });
    }

    renderGroupModalBody();
  }

  function openExpenseDetailModal(expenseId) {
    const state = Store.getState();
    const exp = state.expenses.find(function (e) { return e.id === expenseId; });
    if (!exp) return;
    const grp = state.groups.find(function (g) { return g.id === exp.groupId; });
    const sym = state.settings.currencySymbol || '₹';
    const dec = state.settings.showDecimals !== false;
    const payer = grp && grp.members.find(function (m) { return m.id === exp.paidBy; });

    let rowsHtml = '';
    Object.keys(exp.shares || {}).forEach(function (memberId) {
      const shareAmt = exp.shares[memberId];
      if (!(shareAmt > 0)) return;
      const m = grp && grp.members.find(function (x) { return x.id === memberId; });
      const pct = exp.amount > 0 ? ((shareAmt / exp.amount) * 100).toFixed(1) : '0.0';
      rowsHtml +=
        '<div class="summary-row">' +
        '<div style="display:flex;align-items:center;gap:8px;"><div class="avatar avatar-sm">' + Views.esc(Views.initials(m ? m.name : '?')) + '</div><strong>' + Views.esc(m ? m.name : 'Unknown') + '</strong></div>' +
        '<div><strong>' + Calc.formatINR(shareAmt, sym, dec) + '</strong> <span class="text-muted" style="font-size:0.78rem;">(' + pct + '%)</span></div>' +
        '</div>';
    });

    const bodyHtml =
      '<div style="background:var(--lavender-50);border:1px solid var(--border-subtle);border-radius:14px;padding:16px;margin-bottom:16px;">' +
      '<div class="flex-between">' +
      Views.categoryBadge(exp.category) +
      '<span class="badge badge-purple" style="text-transform:capitalize;">' + Views.esc(exp.splitMethod) + ' Split</span>' +
      '</div>' +
      '<h4 style="font-size:1.2rem;font-weight:800;color:var(--purple-950);margin-top:10px;">' + Views.esc(exp.title) + '</h4>' +
      '<div style="font-size:1.55rem;font-weight:800;color:var(--purple-700);margin:6px 0;">' + Calc.formatINR(exp.amount, sym, dec) + '</div>' +
      '<div class="text-muted" style="font-size:0.84rem;">Paid by <strong>' + Views.esc(payer ? payer.name : 'Unknown') + '</strong> on ' + Views.formatDate(exp.date) + (grp ? ' · ' + Views.esc(grp.name) : '') + '</div>' +
      (exp.description ? '<p style="margin-top:10px;font-size:0.86rem;color:var(--text-secondary);">' + Views.esc(exp.description) + '</p>' : '') +
      '</div>' +
      '<h5 style="font-size:0.82rem;text-transform:uppercase;letter-spacing:0.05em;color:var(--purple-800);margin-bottom:8px;">Split Breakdown</h5>' +
      '<div>' + rowsHtml + '</div>';

    const footerHtml =
      '<button type="button" class="btn btn-danger-soft" id="expModalDeleteBtn">' + Icons.icon('trash-2', 15) + ' Delete</button>' +
      '<button type="button" class="btn btn-secondary" id="expModalEditBtn">' + Icons.icon('pencil', 15) + ' Edit Expense</button>' +
      '<button type="button" class="btn btn-primary" id="expModalCloseBtn">Done</button>';

    openModal('Expense Details', bodyHtml, footerHtml);

    document.getElementById('expModalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('expModalEditBtn').addEventListener('click', function () {
      closeModal();
      startEditExpense(exp.id);
    });
    document.getElementById('expModalDeleteBtn').addEventListener('click', function () {
      closeModal();
      requestDeleteExpense(exp.id);
    });
  }

  function startEditExpense(expenseId) {
    const exp = Store.getState().expenses.find(function (e) { return e.id === expenseId; });
    if (!exp) return;
    editingExpenseId = exp.id;
    Store.setActiveGroup(exp.groupId);
    expenseDraft = {
      groupId: exp.groupId,
      title: exp.title,
      amount: String(exp.amount),
      paidBy: exp.paidBy,
      category: exp.category,
      date: exp.date,
      description: exp.description || '',
      splitMethod: exp.splitMethod,
      participants: exp.participants ? exp.participants.slice() : Object.keys(exp.shares || {}),
      customInputs: exp.splitMethod === 'custom' ? Object.assign({}, exp.shares) : {},
      pctInputs: exp.splitMethod === 'percentage' ? Object.assign({}, exp.splitInputs) : {}
    };
    navigateTo('add-expense');
  }

  function requestDeleteExpense(expenseId) {
    const exp = Store.getState().expenses.find(function (e) { return e.id === expenseId; });
    if (!exp) return;
    confirmAction(
      'Delete Expense?',
      'Are you sure you want to delete "' + exp.title + '"? Group balances will be recalculated automatically.',
      'Delete Expense',
      true,
      function () {
        Store.deleteExpense(expenseId);
        showToast('Expense deleted.', 'success');
        renderApp();
      }
    );
  }

  function openCustomSettlementModal() {
    const group = Store.getActiveGroup();
    if (!group || group.members.length < 2) return;
    const options = group.members.map(function (m) {
      return '<option value="' + m.id + '">' + Views.esc(m.name) + '</option>';
    }).join('');

    const bodyHtml =
      '<div class="form-grid">' +
      '<div class="form-group"><label class="form-label" for="stlFrom">From (Payer)</label><select id="stlFrom" class="form-control">' + options + '</select></div>' +
      '<div class="form-group"><label class="form-label" for="stlTo">To (Receiver)</label><select id="stlTo" class="form-control">' + options + '</select></div>' +
      '<div class="form-group"><label class="form-label" for="stlAmount">Amount (₹)</label><input type="number" id="stlAmount" class="form-control" step="0.01" min="0.01" placeholder="0.00" /></div>' +
      '<div class="form-group"><label class="form-label" for="stlDate">Date</label><input type="date" id="stlDate" class="form-control" value="' + todayISO() + '" /></div>' +
      '<div class="form-group full-width"><label class="form-label" for="stlNote">Note (Optional)</label><input type="text" id="stlNote" class="form-control" placeholder="e.g., Settled via UPI" /></div>' +
      '</div>';

    const footerHtml =
      '<button type="button" class="btn btn-outline" id="stlCancelBtn">Cancel</button>' +
      '<button type="button" class="btn btn-success" id="stlSaveBtn">Record Settlement</button>';

    openModal('Record Custom Settlement', bodyHtml, footerHtml);
    if (group.members[1]) document.getElementById('stlTo').value = group.members[1].id;

    document.getElementById('stlCancelBtn').addEventListener('click', closeModal);
    document.getElementById('stlSaveBtn').addEventListener('click', function () {
      const fromId = document.getElementById('stlFrom').value;
      const toId = document.getElementById('stlTo').value;
      const amt = Number(document.getElementById('stlAmount').value);
      const date = document.getElementById('stlDate').value;
      const note = document.getElementById('stlNote').value;
      if (fromId === toId) {
        showToast('Payer and receiver must be different members.', 'error');
        return;
      }
      if (isNaN(amt) || amt <= 0) {
        showToast('Please enter a valid settlement amount.', 'error');
        return;
      }
      Store.addSettlement({ groupId: group.id, fromId: fromId, toId: toId, amount: Calc.round2(amt), date: date, note: note });
      closeModal();
      showToast('Settlement recorded and balances updated!', 'success');
      renderApp();
    });
  }

  /* --------------------------------------------------------------------------
     Global Event Delegation
     -------------------------------------------------------------------------- */
  function openMobileSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarBackdrop').classList.add('open');
  }

  function closeMobileSidebar() {
    const sb = document.getElementById('sidebar');
    const bd = document.getElementById('sidebarBackdrop');
    if (sb) sb.classList.remove('open');
    if (bd) bd.classList.remove('open');
  }

  function handleGlobalClicks(e) {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      const targetView = navBtn.getAttribute('data-nav');
      if (targetView === 'add-expense' && !navBtn.hasAttribute('data-keep-edit')) {
        editingExpenseId = null;
        expenseDraft = createEmptyExpenseDraft();
      }
      navigateTo(targetView);
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.getAttribute('data-action');
    const state = Store.getState();
    const sym = state.settings.currencySymbol || '₹';

    switch (action) {
      case 'open-create-group':
        openGroupModal(null);
        break;

      case 'edit-group': {
        const g = state.groups.find(function (x) { return x.id === actionEl.getAttribute('data-id'); });
        if (g) openGroupModal(g);
        break;
      }

      case 'select-group': {
        Store.setActiveGroup(actionEl.getAttribute('data-id'));
        expenseDraft = createEmptyExpenseDraft();
        showToast('Switched active group.', 'success');
        navigateTo('dashboard');
        break;
      }

      case 'delete-group': {
        const grp = state.groups.find(function (x) { return x.id === actionEl.getAttribute('data-id'); });
        if (!grp) return;
        confirmAction(
          'Delete Group?',
          'Delete "' + grp.name + '" along with all its expenses and settlements? This cannot be undone.',
          'Delete Group',
          true,
          function () {
            Store.deleteGroup(grp.id);
            showToast('Group "' + grp.name + '" deleted.', 'success');
            renderApp();
          }
        );
        break;
      }

      case 'set-you': {
        const gid = actionEl.getAttribute('data-group');
        const mid = actionEl.getAttribute('data-member');
        Store.updateGroup(gid, { currentUserId: mid });
        showToast('Updated active user profile for this group.', 'success');
        renderApp();
        break;
      }

      case 'rename-member': {
        const gid = actionEl.getAttribute('data-group');
        const mid = actionEl.getAttribute('data-member');
        const grp = state.groups.find(function (x) { return x.id === gid; });
        const mem = grp && grp.members.find(function (m) { return m.id === mid; });
        if (!mem) return;
        openModal(
          'Rename Member',
          '<div class="form-group"><label class="form-label" for="renameMemberInput">Member Name</label>' +
          '<input type="text" id="renameMemberInput" class="form-control" value="' + Views.esc(mem.name) + '" /></div>',
          '<button type="button" class="btn btn-outline" id="rnCancelBtn">Cancel</button>' +
          '<button type="button" class="btn btn-primary" id="rnSaveBtn">Save Name</button>'
        );
        document.getElementById('rnCancelBtn').addEventListener('click', closeModal);
        document.getElementById('rnSaveBtn').addEventListener('click', function () {
          const val = (document.getElementById('renameMemberInput').value || '').trim();
          if (!val) {
            showToast('Member name cannot be empty.', 'error');
            return;
          }
          Store.renameMember(gid, mid, val);
          closeModal();
          showToast('Member renamed to ' + val + '.', 'success');
          renderApp();
        });
        break;
      }

      case 'remove-member': {
        const gid = actionEl.getAttribute('data-group');
        const mid = actionEl.getAttribute('data-member');
        const check = Store.canRemoveMember(gid, mid);
        if (!check.ok) {
          showToast(check.reason, 'error');
          return;
        }
        confirmAction('Remove Member?', 'Remove this member from the group?', 'Remove', true, function () {
          const res = Store.removeMember(gid, mid);
          if (res.ok) {
            showToast('Member removed.', 'success');
            renderApp();
          } else {
            showToast(res.reason, 'error');
          }
        });
        break;
      }

      // Expense Form Actions
      case 'pick-category':
        expenseDraft.category = actionEl.getAttribute('data-category');
        document.querySelectorAll('.category-pill-btn').forEach(function (b) {
          b.classList.toggle('active', b === actionEl);
        });
        updateSplitValidationAndPreview();
        break;

      case 'pick-split-method':
        expenseDraft.splitMethod = actionEl.getAttribute('data-method');
        document.querySelectorAll('.split-tab').forEach(function (b) {
          b.classList.toggle('active', b === actionEl);
        });
        renderApp();
        break;

      case 'participants-all': {
        const grp = state.groups.find(function (g) { return g.id === expenseDraft.groupId; });
        if (grp) {
          expenseDraft.participants = grp.members.map(function (m) { return m.id; });
          renderApp();
        }
        break;
      }

      case 'participants-none':
        expenseDraft.participants = [];
        renderApp();
        break;

      case 'distribute-custom': {
        const amt = Number(expenseDraft.amount) || 0;
        if (amt <= 0 || expenseDraft.participants.length === 0) {
          showToast('Enter a valid amount and select participants first.', 'error');
          return;
        }
        const eq = Calc.calculateEqualSplit(amt, expenseDraft.participants);
        expenseDraft.customInputs = Object.assign({}, eq.shares);
        renderParticipantsAndSplit();
        break;
      }

      case 'equalize-pct': {
        const n = expenseDraft.participants.length;
        if (n === 0) {
          showToast('Select at least one participant first.', 'error');
          return;
        }
        const base = Math.floor((10000 / n)) / 100;
        let sum = 0;
        expenseDraft.pctInputs = {};
        expenseDraft.participants.forEach(function (id, idx) {
          if (idx === n - 1) {
            expenseDraft.pctInputs[id] = Calc.round2(100 - sum);
          } else {
            expenseDraft.pctInputs[id] = base;
            sum += base;
          }
        });
        renderParticipantsAndSplit();
        break;
      }

      case 'reset-expense-form':
        editingExpenseId = null;
        expenseDraft = createEmptyExpenseDraft();
        renderApp();
        break;

      case 'cancel-edit-expense':
        editingExpenseId = null;
        expenseDraft = createEmptyExpenseDraft();
        navigateTo('history');
        break;

      case 'view-expense':
        openExpenseDetailModal(actionEl.getAttribute('data-id'));
        break;

      case 'edit-expense':
        startEditExpense(actionEl.getAttribute('data-id'));
        break;

      case 'delete-expense':
        requestDeleteExpense(actionEl.getAttribute('data-id'));
        break;

      case 'clear-history-filters':
        historyFilters.search = '';
        historyFilters.category = 'All';
        historyFilters.splitMethod = 'All';
        historyFilters.allGroups = false;
        renderApp();
        break;

      // Settlements
      case 'mark-settled': {
        const activeGroup = Store.getActiveGroup();
        if (!activeGroup) return;
        const fromId = actionEl.getAttribute('data-from');
        const toId = actionEl.getAttribute('data-to');
        const amount = Number(actionEl.getAttribute('data-amount'));
        const fromM = activeGroup.members.find(function (m) { return m.id === fromId; });
        const toM = activeGroup.members.find(function (m) { return m.id === toId; });
        confirmAction(
          'Mark as Settled?',
          'Confirm that ' + (fromM ? fromM.name : 'Member') + ' paid ' + Calc.formatINR(amount, sym) + ' to ' + (toM ? toM.name : 'Member') + '?',
          'Mark as Settled',
          false,
          function () {
            Store.addSettlement({
              groupId: activeGroup.id,
              fromId: fromId,
              toId: toId,
              amount: amount,
              date: todayISO(),
              note: 'Marked as settled'
            });
            showToast('Settlement recorded! Balances updated.', 'success');
            renderApp();
          }
        );
        break;
      }

      case 'open-custom-settlement':
        openCustomSettlementModal();
        break;

      case 'delete-settlement': {
        const sid = actionEl.getAttribute('data-id');
        confirmAction('Remove Settlement Record?', 'This will undo the settlement and restore the pending balance.', 'Remove', true, function () {
          Store.deleteSettlement(sid);
          showToast('Settlement record removed.', 'success');
          renderApp();
        });
        break;
      }

      // Exports
      case 'export-pdf': {
        const g = Store.getActiveGroup();
        if (!g) return;
        const exps = Store.getGroupExpenses(g.id);
        const stls = Store.getGroupSettlements(g.id);
        const bal = Calc.computeGroupBalances(g, exps, stls);
        const simp = Calc.minimizeTransactions(bal);
        Export.downloadGroupPDF(g, exps, stls, bal, simp);
        showToast('PDF expense summary downloaded!', 'success');
        break;
      }

      case 'export-csv': {
        const g = Store.getActiveGroup();
        if (!g) return;
        const exps = Store.getGroupExpenses(g.id);
        const stls = Store.getGroupSettlements(g.id);
        const bal = Calc.computeGroupBalances(g, exps, stls);
        const simp = Calc.minimizeTransactions(bal);
        Export.exportGroupCSV(g, exps, stls, bal, simp, sym);
        showToast('CSV transaction export downloaded!', 'success');
        break;
      }

      case 'print-report': {
        const g = Store.getActiveGroup();
        if (!g) return;
        const exps = Store.getGroupExpenses(g.id);
        const stls = Store.getGroupSettlements(g.id);
        const bal = Calc.computeGroupBalances(g, exps, stls);
        const simp = Calc.minimizeTransactions(bal);
        Export.printGroupReport(g, exps, stls, bal, simp, sym);
        break;
      }

      // Settings Data Actions
      case 'export-json-backup': {
        const blob = new Blob([JSON.stringify(Store.getState(), null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'SplitSmart_Backup_' + todayISO() + '.json';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 150);
        showToast('JSON backup downloaded.', 'success');
        break;
      }

      case 'reset-sample-data':
        confirmAction(
          'Reset to Sample Data?',
          'This will replace your current data with the default SplitSmart sample groups and expenses.',
          'Reset Data',
          false,
          function () {
            Store.resetToSampleData();
            editingExpenseId = null;
            expenseDraft = createEmptyExpenseDraft();
            showToast('Sample data restored!', 'success');
            navigateTo('dashboard');
          }
        );
        break;

      case 'clear-all-data':
        confirmAction(
          'Clear All Data?',
          'This will delete all groups, expenses, and settlements from localStorage.',
          'Clear Everything',
          true,
          function () {
            Store.clearAllData();
            editingExpenseId = null;
            expenseDraft = createEmptyExpenseDraft();
            showToast('All data cleared.', 'success');
            renderApp();
          }
        );
        break;
    }
  }

  /* --------------------------------------------------------------------------
     Bootstrap
     -------------------------------------------------------------------------- */
  function init() {
    Icons.hydrate(document);

    const groupSelect = document.getElementById('sidebarGroupSelect');
    if (groupSelect) {
      groupSelect.addEventListener('change', function () {
        if (groupSelect.value) {
          Store.setActiveGroup(groupSelect.value);
          editingExpenseId = null;
          expenseDraft = createEmptyExpenseDraft(groupSelect.value);
          renderApp();
        }
      });
    }

    const menuBtn = document.getElementById('mobileMenuBtn');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (menuBtn) menuBtn.addEventListener('click', openMobileSidebar);
    if (backdrop) backdrop.addEventListener('click', closeMobileSidebar);

    const modalCloseBtn = document.getElementById('modalCloseBtn');
    const modalBackdrop = document.getElementById('appModal');
    if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', function (e) {
        if (e.target === modalBackdrop) closeModal();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
    });

    document.addEventListener('click', handleGlobalClicks);

    renderApp();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
