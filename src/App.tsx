/**
 * Root component of the app.
 *
 * For now it shows a placeholder card with the build it came from, so a
 * preview link can be checked on a phone. Later milestones replace the body
 * with the track builder and simulator shell.
 *
 * @returns The placeholder page.
 */
function App() {
  return (
    <main className="placeholder">
      <img src="/favicon.svg" width="96" height="96" alt="" />
      <h1>Racing Line Simulator</h1>
      <p>Coming soon. This placeholder confirms hosting, previews and offline mode work.</p>
      <p className="build">
        Build: {__BUILD_BRANCH__} @ {__BUILD_COMMIT__}
      </p>
    </main>
  )
}

export default App
