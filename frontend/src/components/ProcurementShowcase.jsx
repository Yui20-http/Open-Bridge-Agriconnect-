import procurementShowcase from '../assets/procurement-showcase.html?raw'

export default function ProcurementShowcase() {
  return <div className="procurement-showcase">
    <iframe
      className="procurement-showcase-frame"
      title="Animated OrderBridge supplier quote showcase"
      srcDoc={procurementShowcase}
      sandbox="allow-scripts"
      loading="eager"
    />
  </div>
}
