import { useState } from 'react'
import type { BuilderPart } from './types'
import {
  checkCombo, describeGauge, designSize, fiberOf, hookLabel, sameGauge, shoppingList, sizeFactor, suggestHook,
  weightFromWpi, weightOf, weightsForHook, yarnLabel,
} from './yarn'
import type { Gauge, YarnChoice } from './yarn'
import { FIBERS, HOOKS, WEIGHTS } from './yarnData'
import type { FiberId, WeightId } from './yarnData'

interface Props {
  yarn: YarnChoice
  onYarn: (next: YarnChoice) => void
  ownGauge: Gauge                     // what "Advanced" uses
  onOwnGauge: (next: Gauge) => void
  gauge: Gauge                        // the gauge in use: the estimate, or your own
  parts: BuilderPart[]
  patternGauge: Gauge | null          // the gauge the generated pattern was worked out for
  onKeepSize: () => void              // work the stitches out again for the new gauge
  onRescale: (from: Gauge, to: Gauge) => void // scale the design for the new yarn (same stitch counts)
  busy: boolean
}

const inches = (v: number) => `${Math.round(v * 2) / 2}"`

export function YarnHelper({ yarn, onYarn, ownGauge, onOwnGauge, gauge, parts, patternGauge, onKeepSize, onRescale, busy }: Props) {
  // The gauge when the helper was opened (or the last choice was made): when the yarn changes from
  // it, ask whether to keep the design's finished size or rescale it for the new yarn
  const [before, setBefore] = useState(gauge)
  const weight = weightOf(yarn.weight)
  const fiber = fiberOf(yarn.fiber)
  const suggested = suggestHook(yarn.weight)
  const suits = weightsForHook(yarn.hookMm)
  const combo = checkCombo(yarn.weight, yarn.hookMm)
  const label = yarnLabel(yarn)

  // Picking a yarn suggests a hook; measuring wraps per inch picks the weight
  const pickWeight = (id: WeightId) => onYarn({ ...yarn, weight: id, wpi: null, hookMm: suggestHook(id) })
  const pickWpi = (wpi: number | null) => {
    if (!wpi || wpi <= 0) return onYarn({ ...yarn, wpi: null })
    const id = weightFromWpi(wpi)
    onYarn({ ...yarn, wpi, weight: id, hookMm: id === yarn.weight ? yarn.hookMm : suggestHook(id) })
  }

  const size = designSize(parts)
  const changed = patternGauge !== null && !sameGauge(patternGauge, gauge)
  const grown = changed ? size.height * sizeFactor(patternGauge, gauge) : size.height
  const list = shoppingList(parts, gauge)
  const yarnWord = yarn.ownGauge ? 'yarn' : label
  const askRescale = parts.length > 0 && !sameGauge(before, gauge)
  const typical = size.height * sizeFactor(before, gauge)

  return (
    <div className="yarn-helper">
      <label>
          Yarn weight
          <select value={yarn.weight} onChange={(e) => pickWeight(e.target.value as WeightId)}>
            {WEIGHTS.map((w) => (
              <option key={w.id} value={w.id}>{w.number} · {w.name} ({w.also})</option>
            ))}
          </select>
      </label>
      <label className="inline" title="Wrap the yarn around a ruler, strands touching, and count the wraps in one inch">
        Or measure it: wraps per inch (WPI)
        <input type="number" min="1" max="60" step="1" placeholder="—" value={yarn.wpi ?? ''}
          onChange={(e) => pickWpi(e.target.value === '' ? null : Number(e.target.value))} />
      </label>
      {yarn.wpi !== null && (
        <p className="muted tip">{yarn.wpi} wraps per inch is {weight.name.toLowerCase()} ({weight.also}) yarn.</p>
      )}

      <label>
        Fiber
        <select value={yarn.fiber} onChange={(e) => onYarn({ ...yarn, fiber: e.target.value as FiberId })}>
          {FIBERS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </label>
      <p className="muted tip">💡 {fiber.tip}</p>

      <label>
        Hook
        <select value={yarn.hookMm} onChange={(e) => onYarn({ ...yarn, hookMm: Number(e.target.value) })}>
          {HOOKS.map((h) => (
            <option key={h.mm} value={h.mm}>{hookLabel(h.mm)}{h.mm === suggested ? ' · suggested' : ''}</option>
          ))}
        </select>
      </label>
      <p className="muted tip">
        For tight amigurumi fabric, use a hook smaller than the yarn label says ({weight.label[0]}–{weight.label[1]} mm):
        about {weight.amigurumi[0]}–{weight.amigurumi[1]} mm.
        {' '}This hook suits:{' '}
        {suits.map((id, i) => (
          <span key={id}>
            {i > 0 && ', '}
            {id === yarn.weight ? <strong>{weightOf(id).name.toLowerCase()}</strong>
              : <button className="link" onClick={() => pickWeight(id)}>{weightOf(id).name.toLowerCase()}</button>}
          </span>
        ))}
        {' '}yarn.
      </p>
      {combo.level !== 'ok' && <p className="warning">⚠️ {combo.message}</p>}

      <div className="gauge-estimate">
        {yarn.ownGauge
          ? <p><strong>Your gauge:</strong> {describeGauge(gauge)}.</p>
          : <p><strong>Estimated gauge:</strong> {describeGauge(gauge)} with {label} on a {yarn.hookMm} mm hook.</p>}
        <p className="muted tip">
          Every hand is different: crochet a small swatch (about 12 sc × 12 rounds), measure the middle, and enter it
          under Advanced for an exact fit.
        </p>
      </div>

      <details className="advanced" open={yarn.ownGauge}>
        <summary>Advanced: enter my own gauge</summary>
        <label className="check">
          <input type="checkbox" checked={yarn.ownGauge} onChange={(e) => onYarn({ ...yarn, ownGauge: e.target.checked })} />
          Use my own gauge instead of the estimate
        </label>
        <div className="row">
          <label>
            Stitches per inch
            <input type="number" min="0.5" step="0.25" value={ownGauge.stitchesPerInch} disabled={!yarn.ownGauge}
              onChange={(e) => onOwnGauge({ ...ownGauge, stitchesPerInch: Number(e.target.value) })} />
          </label>
          <label>
            Rows per inch
            <input type="number" min="0.5" step="0.25" value={ownGauge.rowsPerInch} disabled={!yarn.ownGauge}
              onChange={(e) => onOwnGauge({ ...ownGauge, rowsPerInch: Number(e.target.value) })} />
          </label>
        </div>
      </details>

      {askRescale ? (
        <div className="size-change" role="group" aria-label="Design size for the new yarn">
          <p>
            Your design is <strong>{inches(size.height)} tall</strong>. In {yarn.ownGauge ? 'your gauge' : label}, the same
            stitches make it about <strong>{inches(typical)}</strong>.
          </p>
          <div className="choice-row">
            <button className="secondary" onClick={() => { setBefore(gauge); if (changed) onKeepSize() }} disabled={busy}>
              Keep finished size ({inches(size.height)})
            </button>
            <button className="secondary" onClick={() => { onRescale(before, gauge); setBefore(gauge) }}>
              Rescale to a typical size for this yarn (about {inches(typical)})
            </button>
          </div>
          <p className="muted tip">Keeping the size works the stitches out again; rescaling keeps the stitch counts.</p>
        </div>
      ) : parts.length > 0 && (
        changed ? (
          <div className="size-change">
            <p>
              With {yarn.ownGauge ? 'your gauge' : label}, the pattern you generated ends up about{' '}
              <strong>{inches(grown)} tall</strong> (designed at {inches(size.height)}).
            </p>
            <button className="secondary" onClick={onKeepSize} disabled={busy}>Keep the same finished size</button>
            <p className="muted tip">That works the stitches out again for your new gauge.</p>
          </div>
        ) : (
          <p className="muted">Finished size: about {inches(size.height)} tall × {inches(size.width)} wide.</p>
        )
      )}

      {list.yarn.length > 0 && (
        <div className="shopping">
          <h3>Shopping list</h3>
          <ul>
            {list.yarn.map((item) => (
              <li key={item.color} title={item.parts.join(', ')}>
                <span className="dot" style={{ background: item.color }} />
                {item.name}, {yarnWord}: ~{item.yards} yd
              </li>
            ))}
            {list.safetyEyes.map((e) => (
              <li key={e.mm}>👁️ {e.count} safety eye{e.count === 1 ? '' : 's'}, {e.mm} mm</li>
            ))}
            <li>☁️ Fiberfill stuffing</li>
          </ul>
          <p className="muted tip">Estimated from each part's surface and your gauge, rounded up with about 15% extra.</p>
        </div>
      )}
    </div>
  )
}
