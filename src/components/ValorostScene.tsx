/** Two fixed photographs crossfade without animating blur or image filters. */
export function ValorostScene() {
  return <div className="valorost-scene" aria-hidden="true">
    <div className="valorost-landscape valorost-day" />
    <div className="valorost-landscape valorost-dusk" />
    <div className="valorost-fade valorost-day" />
    <div className="valorost-fade valorost-dusk" />
  </div>;
}
