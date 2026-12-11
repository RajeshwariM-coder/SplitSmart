/* ==========================================================================
   SplitSmart Financial Calculator & Debt Simplification Engine
   ========================================================================== */

(function (global) {
  'use strict';

  function toPaise(amount) {
    return Math.round((Number(amount) || 0) * 100);
  }

  function fromPaise(paise) {
    return Math.round(paise) / 100;
  }

  function round2(num) {
    return Math.round((Number(num) || 0) * 100) / 100;
  }

  function formatINR(amount, symbol, showDecimals) {
    const sym = symbol || '₹';
    const val = Number(amount) || 0;
    const abs = Math.abs(val);
    const decimals = showDecimals === false && Number.isInteger(round2(abs)) ? 0 : 2;
    const formatted = abs.toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    return (val < -0.005 ? '-' : '') + sym + formatted;
  }

  function formatPlainINR(amount) {
    const val = Number(amount) || 0;
    const abs = Math.abs(val);
    const formatted = abs.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return (val < -0.005 ? '-' : '') + 'Rs. ' + formatted;
  }

  /**
   * Equal split with exact paise remainder distribution.
   */
  function calculateEqualSplit(totalAmount, participantIds) {
    const totalPaise = toPaise(totalAmount);
    const count = participantIds.length;
    const shares = {};
    if (count === 0 || totalPaise <= 0) {
      participantIds.forEach(function (id) { shares[id] = 0; });
      return { valid: count > 0 && totalPaise > 0, shares: shares, error: count === 0 ? 'Select at least one participant.' : '' };
    }
    const base = Math.floor(totalPaise / count);
    const remainder = totalPaise % count;
    participantIds.forEach(function (id, idx) {
      shares[id] = fromPaise(base + (idx < remainder ? 1 : 0));
    });
    return { valid: true, shares: shares, error: '' };
  }

  /**
   * Custom split validation and normalization.
   */
  function calculateCustomSplit(totalAmount, participantIds, customMap) {
    const totalPaise = toPaise(totalAmount);
    const shares = {};
    let sumPaise = 0;

    for (let i = 0; i < participantIds.length; i++) {
      const id = participantIds[i];
      const raw = Number(customMap[id]);
      if (isNaN(raw) || raw < 0) {
        return { valid: false, shares: shares, sum: 0, diff: totalAmount, error: 'Custom amounts cannot be negative.' };
      }
      const p = toPaise(raw);
      shares[id] = fromPaise(p);
      sumPaise += p;
    }

    const diffPaise = totalPaise - sumPaise;
    const valid = participantIds.length > 0 && totalPaise > 0 && Math.abs(diffPaise) === 0;
    let error = '';
    if (participantIds.length === 0) {
      error = 'Select at least one participant.';
    } else if (diffPaise !== 0) {
      error = diffPaise > 0
        ? 'Remaining amount to allocate: ' + formatINR(fromPaise(diffPaise))
        : 'Custom amounts exceed total by ' + formatINR(fromPaise(Math.abs(diffPaise)));
    }

    return {
      valid: valid,
      shares: shares,
      sum: fromPaise(sumPaise),
      diff: fromPaise(diffPaise),
      error: error
    };
  }

  /**
   * Percentage split with Hamilton (largest remainder) exact paise allocation.
   */
  function calculatePercentageSplit(totalAmount, participantIds, pctMap) {
    const totalPaise = toPaise(totalAmount);
    const shares = {};
    let sumPct = 0;

    if (participantIds.length === 0) {
      return { valid: false, shares: shares, sumPct: 0, diffPct: 100, error: 'Select at least one participant.' };
    }

    const rawEntries = [];
    for (let i = 0; i < participantIds.length; i++) {
      const id = participantIds[i];
      const pct = Number(pctMap[id]);
      if (isNaN(pct) || pct < 0) {
        return { valid: false, shares: shares, sumPct: 0, diffPct: 100, error: 'Percentages cannot be negative.' };
      }
      sumPct += pct;
      const exactPaise = totalPaise * (pct / 100);
      const floored = Math.floor(exactPaise);
      rawEntries.push({
        id: id,
        floored: floored,
        remainder: exactPaise - floored
      });
    }

    const diffPct = round2(100 - sumPct);
    const pctValid = Math.abs(diffPct) <= 0.01;

    // Distribute remaining paise by largest fractional remainder
    const allocatedPaise = rawEntries.reduce(function (acc, item) { return acc + item.floored; }, 0);
    let leftover = totalPaise - allocatedPaise;
    const sortedByRem = rawEntries.slice().sort(function (a, b) {
      return b.remainder - a.remainder;
    });
    for (let j = 0; j < sortedByRem.length && leftover > 0; j++) {
      sortedByRem[j].floored += 1;
      leftover -= 1;
    }

    rawEntries.forEach(function (item) {
      shares[item.id] = fromPaise(item.floored);
    });

    let error = '';
    if (!pctValid) {
      error = diffPct > 0
        ? 'Remaining percentage to allocate: ' + diffPct.toFixed(1) + '%'
        : 'Percentages exceed 100% by ' + Math.abs(diffPct).toFixed(1) + '%';
    }

    return {
      valid: pctValid && totalPaise > 0,
      shares: shares,
      sumPct: round2(sumPct),
      diffPct: diffPct,
      error: error
    };
  }

  /**
   * Computes per-member totals and net balances for a group.
   */
  function computeGroupBalances(group, expenses, settlements) {
    const memberMap = {};
    group.members.forEach(function (m) {
      memberMap[m.id] = {
        member: m,
        paid: 0,
        share: 0,
        settlementsPaid: 0,
        settlementsReceived: 0,
        netBalance: 0
      };
    });

    let totalExpensesPaise = 0;

    expenses.forEach(function (exp) {
      const amtPaise = toPaise(exp.amount);
      totalExpensesPaise += amtPaise;
      if (memberMap[exp.paidBy]) {
        memberMap[exp.paidBy].paid += amtPaise;
      }
      if (exp.shares) {
        Object.keys(exp.shares).forEach(function (memberId) {
          if (memberMap[memberId]) {
            memberMap[memberId].share += toPaise(exp.shares[memberId]);
          }
        });
      }
    });

    settlements.forEach(function (st) {
      const stPaise = toPaise(st.amount);
      if (memberMap[st.fromId]) {
        memberMap[st.fromId].settlementsPaid += stPaise;
      }
      if (memberMap[st.toId]) {
        memberMap[st.toId].settlementsReceived += stPaise;
      }
    });

    const list = group.members.map(function (m) {
      const rec = memberMap[m.id];
      const netPaise = rec.paid - rec.share + rec.settlementsPaid - rec.settlementsReceived;
      return {
        member: m,
        paid: fromPaise(rec.paid),
        share: fromPaise(rec.share),
        settlementsPaid: fromPaise(rec.settlementsPaid),
        settlementsReceived: fromPaise(rec.settlementsReceived),
        netBalance: fromPaise(netPaise),
        netPaise: netPaise
      };
    });

    return {
      totalExpenses: fromPaise(totalExpensesPaise),
      members: list,
      byId: list.reduce(function (acc, item) {
        acc[item.member.id] = item;
        return acc;
      }, {})
    };
  }

  /**
   * Greedy cash-flow minimization algorithm to minimize settlement transactions.
   */
  function minimizeTransactions(balanceSummary) {
    const debtors = [];
    const creditors = [];

    balanceSummary.members.forEach(function (item) {
      if (item.netPaise < -1) {
        debtors.push({ member: item.member, paise: -item.netPaise });
      } else if (item.netPaise > 1) {
        creditors.push({ member: item.member, paise: item.netPaise });
      }
    });

    debtors.sort(function (a, b) { return b.paise - a.paise; });
    creditors.sort(function (a, b) { return b.paise - a.paise; });

    const transactions = [];
    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {
      const d = debtors[i];
      const c = creditors[j];
      const settledPaise = Math.min(d.paise, c.paise);

      if (settledPaise > 1) {
        transactions.push({
          fromId: d.member.id,
          fromName: d.member.name,
          toId: c.member.id,
          toName: c.member.name,
          amount: fromPaise(settledPaise),
          paise: settledPaise
        });
      }

      d.paise -= settledPaise;
      c.paise -= settledPaise;

      if (d.paise <= 1) i++;
      if (c.paise <= 1) j++;
    }

    return transactions;
  }

  /**
   * Aggregates monthly spending across the last 6 months (or active range).
   */
  function aggregateMonthlyExpenses(expenses, monthsCount) {
    const count = monthsCount || 6;
    const buckets = {};
    let maxDate = new Date();

    if (expenses.length > 0) {
      expenses.forEach(function (e) {
        const d = new Date(e.date + 'T00:00:00');
        if (!isNaN(d.getTime()) && d > maxDate) {
          maxDate = d;
        }
      });
    }

    const keys = [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(maxDate.getFullYear(), maxDate.getMonth() - i, 1);
      const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      keys.push(key);
      buckets[key] = {
        key: key,
        label: monthNames[d.getMonth()] + ' ' + String(d.getFullYear()).slice(-2),
        shortLabel: monthNames[d.getMonth()],
        totalPaise: 0,
        count: 0
      };
    }

    expenses.forEach(function (e) {
      const key = (e.date || '').slice(0, 7);
      if (buckets[key]) {
        buckets[key].totalPaise += toPaise(e.amount);
        buckets[key].count += 1;
      }
    });

    return keys.map(function (k) {
      return {
        key: buckets[k].key,
        label: buckets[k].label,
        shortLabel: buckets[k].shortLabel,
        total: fromPaise(buckets[k].totalPaise),
        count: buckets[k].count
      };
    });
  }

  /**
   * Aggregates expenses by category.
   */
  function aggregateByCategory(expenses) {
    const categories = ['Food', 'Travel', 'Rent', 'Shopping', 'Utilities', 'Other'];
    const map = {};
    let totalPaise = 0;

    categories.forEach(function (c) {
      map[c] = { category: c, totalPaise: 0, count: 0 };
    });

    expenses.forEach(function (e) {
      const cat = map[e.category] ? e.category : 'Other';
      const p = toPaise(e.amount);
      map[cat].totalPaise += p;
      map[cat].count += 1;
      totalPaise += p;
    });

    return categories
      .map(function (c) {
        const item = map[c];
        return {
          category: item.category,
          total: fromPaise(item.totalPaise),
          count: item.count,
          percentage: totalPaise > 0 ? round2((item.totalPaise / totalPaise) * 100) : 0
        };
      })
      .filter(function (item) {
        return item.total > 0;
      });
  }

  global.SplitSmart = global.SplitSmart || {};
  global.SplitSmart.Calc = {
    toPaise: toPaise,
    fromPaise: fromPaise,
    round2: round2,
    formatINR: formatINR,
    formatPlainINR: formatPlainINR,
    calculateEqualSplit: calculateEqualSplit,
    calculateCustomSplit: calculateCustomSplit,
    calculatePercentageSplit: calculatePercentageSplit,
    computeGroupBalances: computeGroupBalances,
    minimizeTransactions: minimizeTransactions,
    aggregateMonthlyExpenses: aggregateMonthlyExpenses,
    aggregateByCategory: aggregateByCategory
  };
})(window);
