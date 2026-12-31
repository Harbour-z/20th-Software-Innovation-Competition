/**
 * SimuCanvas Constrained IR/DSL Validator, Deterministic Simulator, and Invariant Checker.
 * Pure ES module with zero external dependencies (Node.js 18+ & modern browsers).
 * Target launch domain: Operating System Page Replacement & Virtual Memory Mechanisms.
 */

export const SUPPORTED_DOMAIN = 'OS_PAGE_REPLACEMENT';
export const SUPPORTED_POLICIES = ['FIFO', 'LRU', 'OPT', 'CLOCK', 'ENHANCED_CLOCK'];
export const SUPPORTED_CLOCK_VARIANTS = [
  'FOUR_PASS_CLEAR_R_ON_PASS2', // Silberschatz / 408 标准四轮扫描：(0,0) -> (0,1)[清R] -> (0,0) -> (0,1)
  'TWO_PASS_UNIFIED_SWEEP'      // 简化变体：单轮优先找(0,0)，若无则在扫描同时清R，仅用于对照不同教材口径
];
export const SUPPORTED_POINTER_MODES = ['NEXT_SLOT', 'STAY_SLOT'];

/**
 * Validate a constrained SimuCanvas IR spec.
 * Never throws; returns structured diagnostics for UI display and repair guidance.
 */
export function validateSpec(spec) {
  const errors = [];
  const warnings = [];
  const allowedTopKeys = new Set([
    'schema_version',
    'domain',
    'title',
    'policy',
    'capacity',
    'clock_variant',
    'pointer_after_replace',
    'initial_frames',
    'refs',
    'source_note'
  ]);

  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    return {
      ok: false,
      errors: [{ path: '$', code: 'INVALID_ROOT', message: '规格必须是 JSON 对象', hint: '请提供包含 domain / policy / capacity / refs 的对象。' }],
      warnings: []
    };
  }

  for (const key of Object.keys(spec)) {
    if (!allowedTopKeys.has(key)) {
      warnings.push({
        path: `$.${key}`,
        code: 'UNKNOWN_FIELD',
        message: `未识别的字段 "${key}"（将被忽略）`,
        hint: `允许的字段：${[...allowedTopKeys].join(', ')}`
      });
    }
  }

  if (spec.domain !== SUPPORTED_DOMAIN) {
    errors.push({
      path: '$.domain',
      code: 'OUT_OF_SCOPE_DOMAIN',
      message: `当前 V1 内核仅支持 "${SUPPORTED_DOMAIN}"，收到 "${String(spec.domain)}"`,
      hint: '超界题目应进入诚实拒答/降级提示，而不是强行套用错误模板。'
    });
  }

  if (!SUPPORTED_POLICIES.includes(spec.policy)) {
    errors.push({
      path: '$.policy',
      code: 'UNSUPPORTED_POLICY',
      message: `不支持的置换策略 "${String(spec.policy)}"`,
      hint: `允许的枚举值：${SUPPORTED_POLICIES.join(' | ')}`
    });
  }

  if (!Number.isInteger(spec.capacity) || spec.capacity < 1 || spec.capacity > 12) {
    errors.push({
      path: '$.capacity',
      code: 'INVALID_CAPACITY',
      message: `物理页框数 capacity 必须是 1~12 之间的整数，收到 ${JSON.stringify(spec.capacity)}`,
      hint: '典型教学示例通常为 3 或 4 个页框。'
    });
  }

  if (spec.policy === 'ENHANCED_CLOCK') {
    if (!spec.clock_variant) {
      errors.push({
        path: '$.clock_variant',
        code: 'AMBIGUOUS_VARIANT_REQUIRED',
        message: '改进型 CLOCK 存在多种教材扫描口径，必须显式指定 clock_variant 并经用户确认',
        hint: `请选择：${SUPPORTED_CLOCK_VARIANTS.join(' | ')}`
      });
    } else if (!SUPPORTED_CLOCK_VARIANTS.includes(spec.clock_variant)) {
      errors.push({
        path: '$.clock_variant',
        code: 'INVALID_CLOCK_VARIANT',
        message: `未知的改进型 CLOCK 变体 "${String(spec.clock_variant)}"`,
        hint: `允许值：${SUPPORTED_CLOCK_VARIANTS.join(' | ')}`
      });
    }
  }

  if (spec.pointer_after_replace !== undefined && !SUPPORTED_POINTER_MODES.includes(spec.pointer_after_replace)) {
    errors.push({
      path: '$.pointer_after_replace',
      code: 'INVALID_POINTER_MODE',
      message: `未知的指针推进规则 "${String(spec.pointer_after_replace)}"`,
      hint: `允许值：${SUPPORTED_POINTER_MODES.join(' | ')}`
    });
  }

  if (!Array.isArray(spec.refs) || spec.refs.length === 0) {
    errors.push({
      path: '$.refs',
      code: 'EMPTY_REFS',
      message: '页面访问序列 refs 必须为非空数组',
      hint: '示例：[{"page":1,"w":0},{"page":2,"w":1}]'
    });
  } else if (spec.refs.length > 64) {
    errors.push({
      path: '$.refs',
      code: 'REFS_TOO_LONG',
      message: `为保证单步观察可读性，refs 长度限制 ≤ 64，收到 ${spec.refs.length}`,
      hint: '请截取课件中的核心片段（建议 8~24 步）。'
    });
  } else {
    spec.refs.forEach((item, i) => {
      if (typeof item === 'number') {
        if (!Number.isInteger(item) || item < 0) {
          errors.push({
            path: `$.refs[${i}]`,
            code: 'INVALID_PAGE_ID',
            message: `页号必须为非负整数，收到 ${JSON.stringify(item)}`,
            hint: '请使用 0, 1, 2... 等非负整数页号。'
          });
        }
      } else if (item && typeof item === 'object') {
        if (!Number.isInteger(item.page) || item.page < 0) {
          errors.push({
            path: `$.refs[${i}].page`,
            code: 'INVALID_PAGE_ID',
            message: `refs[${i}].page 必须为非负整数，收到 ${JSON.stringify(item.page)}`,
            hint: '检查截图 OCR 是否把数字误识别为字母（如 O 与 0）。'
          });
        }
        if (item.w !== undefined && item.w !== 0 && item.w !== 1) {
          errors.push({
            path: `$.refs[${i}].w`,
            code: 'INVALID_WRITE_BIT',
            message: `读写标记 w 必须为 0（读）或 1（写），收到 ${JSON.stringify(item.w)}`,
            hint: '只有写操作会将修改位 M 置 1。'
          });
        }
      } else {
        errors.push({
          path: `$.refs[${i}]`,
          code: 'INVALID_REF_ITEM',
          message: `无法解析的访问项：${JSON.stringify(item)}`,
          hint: '每项应为整数页号或 {"page": number, "w": 0|1}。'
        });
      }
    });
  }

  return { ok: errors.length === 0, errors, warnings };
}

function normalizeRefs(refs) {
  return refs.map((r) => (typeof r === 'number' ? { page: r, w: 0 } : { page: r.page, w: r.w ? 1 : 0 }));
}

function cloneFrames(frames) {
  return frames.map((f) => (f ? { ...f } : null));
}

/**
 * Deterministic OS Page Replacement Kernel.
 */
export function simulate(spec) {
  const validation = validateSpec(spec);
  if (!validation.ok) {
    return { ok: false, validation, steps: [], summary: null, invariants: null };
  }

  const refs = normalizeRefs(spec.refs);
  const cap = spec.capacity;
  const policy = spec.policy;
  const clockVariant = spec.clock_variant || 'FOUR_PASS_CLEAR_R_ON_PASS2';
  const pointerMode = spec.pointer_after_replace || 'NEXT_SLOT';

  const frames = new Array(cap).fill(null); // { page, r, m, loadedAt, lastUsedAt }
  let pointer = 0;
  let faults = 0;
  let hits = 0;
  let dirtyWritebacks = 0;
  const steps = [];

  for (let t = 0; t < refs.length; t++) {
    const { page, w } = refs[t];
    const pointerBefore = pointer;
    const prevFrames = cloneFrames(frames);
    const hitIdx = frames.findIndex((f) => f && f.page === page);

    let isHit = false;
    let evicted = null;
    let replacedIdx = -1;
    let evictReason = '';
    let scanPasses = 0;
    let wroteBack = false;

    if (hitIdx !== -1) {
      isHit = true;
      hits++;
      const f = frames[hitIdx];
      f.r = 1;
      if (w === 1) f.m = 1;
      f.lastUsedAt = t;
      replacedIdx = hitIdx;
      evictReason = `命中页框 F${hitIdx}，更新访问信息${w ? '并置脏位 M=1' : ''}`;
    } else {
      faults++;
      const emptyIdx = frames.findIndex((f) => f === null);
      if (emptyIdx !== -1) {
        replacedIdx = emptyIdx;
        frames[emptyIdx] = { page, r: 1, m: w, loadedAt: t, lastUsedAt: t };
        evictReason = `存在空闲页框 F${emptyIdx}，直接装入页 ${page}`;
        if ((policy === 'CLOCK' || policy === 'ENHANCED_CLOCK') && pointerMode === 'NEXT_SLOT') {
          pointer = (emptyIdx + 1) % cap;
        }
      } else {
        if (policy === 'FIFO') {
          let oldest = 0;
          for (let i = 1; i < cap; i++) {
            if (frames[i].loadedAt < frames[oldest].loadedAt) oldest = i;
          }
          replacedIdx = oldest;
          evictReason = `FIFO：页 ${frames[oldest].page} 装入最早（t=${frames[oldest].loadedAt}）`;
        } else if (policy === 'LRU') {
          let lru = 0;
          for (let i = 1; i < cap; i++) {
            if (frames[i].lastUsedAt < frames[lru].lastUsedAt) lru = i;
          }
          replacedIdx = lru;
          evictReason = `LRU：页 ${frames[lru].page} 最久未使用（上次访问 t=${frames[lru].lastUsedAt}）`;
        } else if (policy === 'OPT') {
          let victim = 0;
          let farthest = -1;
          for (let i = 0; i < cap; i++) {
            let nextUse = Infinity;
            for (let j = t + 1; j < refs.length; j++) {
              if (refs[j].page === frames[i].page) {
                nextUse = j;
                break;
              }
            }
            if (nextUse > farthest || (nextUse === farthest && frames[i].loadedAt < frames[victim].loadedAt)) {
              farthest = nextUse;
              victim = i;
            }
          }
          replacedIdx = victim;
          evictReason = farthest === Infinity
            ? `OPT：页 ${frames[victim].page} 今后不再访问`
            : `OPT：页 ${frames[victim].page} 下次访问最远（t=${farthest}）`;
        } else if (policy === 'CLOCK') {
          let guard = 0;
          while (guard <= cap * 2) {
            guard++;
            scanPasses = Math.ceil(guard / cap);
            if (frames[pointer].r === 0) {
              replacedIdx = pointer;
              evictReason = `CLOCK：第 ${scanPasses} 轮扫描到 F${pointer}（页 ${frames[pointer].page}, R=0）`;
              break;
            }
            frames[pointer].r = 0;
            pointer = (pointer + 1) % cap;
          }
        } else if (policy === 'ENHANCED_CLOCK') {
          if (clockVariant === 'FOUR_PASS_CLEAR_R_ON_PASS2') {
            let found = -1;
            // Pass 1: find (0, 0), do NOT clear R
            for (let k = 0; k < cap; k++) {
              const idx = (pointer + k) % cap;
              if (frames[idx].r === 0 && frames[idx].m === 0) {
                found = idx; scanPasses = 1;
                evictReason = `改进型 CLOCK 第 1 轮找到 (R=0,M=0)：F${idx}（页 ${frames[idx].page}）`;
                break;
              }
            }
            // Pass 2: find (0, 1), clear R on skipped entries
            if (found === -1) {
              for (let k = 0; k < cap; k++) {
                const idx = (pointer + k) % cap;
                if (frames[idx].r === 0 && frames[idx].m === 1) {
                  found = idx; scanPasses = 2;
                  evictReason = `改进型 CLOCK 第 2 轮找到 (R=0,M=1)：F${idx}（页 ${frames[idx].page}）`;
                  break;
                }
                frames[idx].r = 0;
              }
            }
            // Pass 3: find (0, 0) after R bits cleared
            if (found === -1) {
              for (let k = 0; k < cap; k++) {
                const idx = (pointer + k) % cap;
                if (frames[idx].r === 0 && frames[idx].m === 0) {
                  found = idx; scanPasses = 3;
                  evictReason = `改进型 CLOCK 第 3 轮（清 R 后）找到 (R=0,M=0)：F${idx}（页 ${frames[idx].page}）`;
                  break;
                }
              }
            }
            // Pass 4: find (0, 1)
            if (found === -1) {
              for (let k = 0; k < cap; k++) {
                const idx = (pointer + k) % cap;
                if (frames[idx].r === 0 && frames[idx].m === 1) {
                  found = idx; scanPasses = 4;
                  evictReason = `改进型 CLOCK 第 4 轮（清 R 后）找到 (R=0,M=1)：F${idx}（页 ${frames[idx].page}）`;
                  break;
                }
              }
            }
            replacedIdx = found;
          } else {
            // TWO_PASS_UNIFIED_SWEEP variant
            let found = -1;
            for (let k = 0; k < cap; k++) {
              const idx = (pointer + k) % cap;
              if (frames[idx].r === 0 && frames[idx].m === 0) {
                found = idx; scanPasses = 1;
                evictReason = `简化变体第 1 轮找到 (0,0)：F${idx}（页 ${frames[idx].page}）`;
                break;
              }
              frames[idx].r = 0;
            }
            if (found === -1) {
              for (let k = 0; k < cap; k++) {
                const idx = (pointer + k) % cap;
                if (frames[idx].r === 0 && frames[idx].m === 1) {
                  found = idx; scanPasses = 2;
                  evictReason = `简化变体第 2 轮找到 (0,1)：F${idx}（页 ${frames[idx].page}）`;
                  break;
                }
              }
            }
            if (found === -1) {
              found = pointer; scanPasses = 2;
              evictReason = `简化变体第 2 轮兜底选中 (0,0)：F${found}（页 ${frames[found].page}）`;
            }
            replacedIdx = found;
          }
        }

        evicted = { ...frames[replacedIdx] };
        if (evicted.m === 1) {
          dirtyWritebacks++;
          wroteBack = true;
        }
        frames[replacedIdx] = { page, r: 1, m: w, loadedAt: t, lastUsedAt: t };
        if (policy === 'CLOCK' || policy === 'ENHANCED_CLOCK') {
          pointer = pointerMode === 'NEXT_SLOT' ? (replacedIdx + 1) % cap : replacedIdx;
        }
      }
    }

    steps.push({
      step: t,
      page,
      w,
      hit: isHit,
      fault: !isHit,
      replacedIdx,
      evicted: evicted ? { page: evicted.page, r: evicted.r, m: evicted.m } : null,
      wroteBack,
      evictReason,
      scanPasses,
      pointerBefore,
      pointerAfter: pointer,
      faultCount: faults,
      hitCount: hits,
      dirtyWritebacks,
      prevFrames,
      frames: cloneFrames(frames)
    });
  }

  const summary = {
    policy,
    capacity: cap,
    clock_variant: policy === 'ENHANCED_CLOCK' ? clockVariant : null,
    total_refs: refs.length,
    faults,
    hits,
    fault_rate: Number((faults / refs.length).toFixed(4)),
    dirty_writebacks: dirtyWritebacks
  };

  const invariants = verifyInvariants(spec, steps, summary);
  return { ok: invariants.all_ok, validation, steps, summary, invariants };
}

/**
 * Check 7 mathematical invariants on any simulation trace.
 * Works both for Route 3 traces and to catch silent bugs in Route 1 traces!
 */
export function verifyInvariants(spec, steps, summary) {
  const checks = [];
  const cap = spec.capacity;
  const refs = normalizeRefs(spec.refs);

  // INV-1: Capacity bound
  const inv1 = steps.every((s) => s.frames.filter(Boolean).length <= cap && s.frames.length <= cap);
  checks.push({ id: 'INV-1', name: '页框容量上界', ok: inv1, detail: `每步驻留页数 ≤ ${cap}` });

  // INV-2: Uniqueness of resident virtual pages
  const inv2 = steps.every((s) => {
    const pages = s.frames.filter(Boolean).map((f) => f.page);
    return new Set(pages).size === pages.length;
  });
  checks.push({ id: 'INV-2', name: '驻留页唯一性', ok: inv2, detail: '同一物理页框集不存在重复虚拟页' });

  // INV-3: Requested page resident post-step
  const inv3 = steps.every((s, i) => s.frames.filter(Boolean).some((f) => f.page === refs[i].page));
  checks.push({ id: 'INV-3', name: '访问页必驻留', ok: inv3, detail: '每步执行后目标页必在内存中' });

  // INV-4: Hit consistency
  const inv4 = steps.every((s, i) => {
    const wasResident = s.prevFrames.filter(Boolean).some((f) => f.page === refs[i].page);
    const prevFaults = i === 0 ? 0 : steps[i - 1].faultCount;
    return s.hit === wasResident && (!s.hit || (s.evicted === null && s.faultCount === prevFaults));
  });
  checks.push({ id: 'INV-4', name: '命中判定一致性', ok: inv4, detail: '命中 ⇔ 前一状态已驻留且无换出、缺页计数不变' });

  // INV-5: Fault / eviction accounting
  const inv5 = steps.every((s, i) => {
    const prevFaults = i === 0 ? 0 : steps[i - 1].faultCount;
    if (s.hit) return s.faultCount === prevFaults;
    const prevFull = s.prevFrames.filter(Boolean).length === cap;
    return s.faultCount === prevFaults + 1 && (!prevFull || s.evicted !== null);
  });
  checks.push({ id: 'INV-5', name: '缺页与换出守恒', ok: inv5, detail: '缺页必 +1；满框缺页必换出恰好 1 页' });

  // INV-6: Dirty writeback conservation
  let expectedWB = 0;
  let inv6 = true;
  for (const s of steps) {
    if (s.evicted && s.evicted.m === 1) expectedWB++;
    if (s.dirtyWritebacks !== expectedWB) {
      inv6 = false;
      break;
    }
  }
  checks.push({ id: 'INV-6', name: '脏页写回守恒', ok: inv6, detail: `换出 M=1 页数应等于写回计数 (${expectedWB})` });

  // INV-7: OPT lower bound sanity check
  let optFaults = null;
  let inv7 = true;
  if (spec.policy !== 'OPT') {
    const optRes = simulate({ ...spec, policy: 'OPT' });
    optFaults = optRes.summary.faults;
    inv7 = summary.faults >= optFaults;
  } else {
    optFaults = summary.faults;
  }
  checks.push({
    id: 'INV-7',
    name: 'OPT 理论下界校验',
    ok: inv7,
    detail: `实际缺页 ${summary.faults} ≥ OPT 下界 ${optFaults}`
  });

  return {
    all_ok: checks.every((c) => c.ok),
    opt_lower_bound: optFaults,
    checks
  };
}

/**
 * Helper: Detect Belady's anomaly across capacities for a given policy & refs.
 */
export function checkBelady(refs, policy, capA = 3, capB = 4) {
  const resA = simulate({ domain: SUPPORTED_DOMAIN, policy, capacity: capA, refs });
  const resB = simulate({ domain: SUPPORTED_DOMAIN, policy, capacity: capB, refs });
  return {
    policy,
    capA, faultsA: resA.summary.faults,
    capB, faultsB: resB.summary.faults,
    anomaly_detected: resB.summary.faults > resA.summary.faults
  };
}
