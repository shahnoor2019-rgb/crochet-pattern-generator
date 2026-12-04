import type { Abbreviation, Materials } from './materials'

// The generated pattern laid out like a published one: Materials, Abbreviations, each part's
// rounds, then Assembly. PatternView (Pattern mode) puts these together; printing prints that page.

export function MaterialsList({ materials }: { materials: Materials }) {
  return (
    <div className="materials">
      <h4>Yarn</h4>
      <ul>
        {materials.yarn.map((y) => (
          <li key={y.color}><span className="dot" style={{ background: y.color }} /> {y.text}</li>
        ))}
      </ul>
      <h4>Hook</h4>
      <ul><li>{materials.hook}</li></ul>
      {materials.safetyEyes.length > 0 && (
        <>
          <h4>Safety eyes</h4>
          <ul>{materials.safetyEyes.map((e) => <li key={e}>{e}</li>)}</ul>
        </>
      )}
      {materials.stuffing && (
        <>
          <h4>Stuffing</h4>
          <ul><li>{materials.stuffing}</li></ul>
        </>
      )}
      <h4>Notions</h4>
      <ul>{materials.notions.map((n) => <li key={n}>{n}</li>)}</ul>
      {materials.optional.length > 0 && (
        <>
          <h4>Optional</h4>
          <ul>{materials.optional.map((n) => <li key={n}>{n}</li>)}</ul>
        </>
      )}
    </div>
  )
}

export function AbbreviationList({ abbreviations }: { abbreviations: Abbreviation[] }) {
  return (
    <dl className="abbreviations">
      {abbreviations.map((a) => (
        <div key={a.short}><dt>{a.short}</dt><dd>{a.meaning}</dd></div>
      ))}
    </dl>
  )
}
