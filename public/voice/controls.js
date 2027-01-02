// Static markup shared by the website, offline page and draft dialogs.
export const controls = `
    <div class="surface">
      <header>
        <a class="brand" target="_top" href="/">Tool<span>so.me</span></a>
        <div class="mark" data-icon="voice"></div>
        <strong id="heading">Voice</strong>

        <button
          id="vault"
          aria-label="Saved sessions"
          title="Saved sessions"
          data-icon="folder"
        ></button>
        <button id="manage" data-icon="box">Models</button>
      </header>
      <section id="convert" hidden>
        <div class="strip">
          <label
            >Script<select id="script">
              <option value="devanagari">Hindi / Marathi</option>
              <option value="bengali">Bengali</option>
              <option value="gujarati">Gujarati</option>
              <option value="gurmukhi">Punjabi</option>
            </select></label
          >
          <label
            >Direction<select id="direction">
              <option value="read">To Roman letters</option>
              <option value="write">From Roman · ITRANS</option>
            </select></label
          >
        </div>
        <div class="columns">
          <textarea
            dir="auto"
            id="original"
            placeholder="Paste text here"
            aria-label="Source text"
          ></textarea
          ><textarea
            dir="auto"
            id="roman"
            aria-label="Converted text"
            placeholder="Your converted text"
          ></textarea>
        </div>
        <div class="strip">
          <button id="sample">Try example</button
          ><button class="primary" id="copyRoman" data-icon="copy">
            Copy result
          </button>
        </div>
        <small id="romanHelp"
          >Phonetic spelling can vary. Edit the result before copying.</small
        >
      </section>

      <div id="voice">
        <aside id="library">
          <h3>Workspace</h3>
          <div class="switch" id="tabs">
            <button data-icon="file" id="upload">Import file</button
            ><button data-icon="mic" id="record">Record</button
            ><button data-icon="captions" id="captions">Subtitles</button>
          </div>

          <div class="archive">
            <h3 data-icon="folder">Saved recordings</h3>
            <div id="sessions"></div>
          </div>
          <button id="new" data-icon="plus">New session</button>
        </aside>
        <section id="editor">
          <div class="strip top">
            <h2 id="sessionTitle">Transcribe a file</h2>
            <button id="store" hidden data-icon="bookmark">Save locally</button>
          </div>
          <section id="drop">
            <div id="blank">
              <div class="art" aria-hidden="true">
                <div class="wave"></div>
                <div class="medallion" id="badge" data-icon="upload"></div>
                <div class="wave"></div>
              </div>
              <h2 id="prompt">Drop audio or video here</h2>
              <p id="hint">MP3, WAV, M4A, WebM or MP4</p>
              <button class="primary" data-icon="folder" id="browse">
                Choose file
              </button>
              <button id="recordInstead" data-icon="mic">Record instead</button>
            </div>
            <input type="file" hidden id="file" accept="audio/*,video/*" />
            <div id="track" hidden>
              <div class="strip">
                <strong id="filename"></strong
                ><button
                  class="square"
                  aria-label="Clear recording"
                  title="Clear recording"
                  id="clear"
                  data-icon="x"
                ></button>
              </div>
              <video id="player" playsinline controls></video>
              <canvas
                width="1300"
                height="96"
                id="peaks"
                aria-label="Recording waveform"
              ></canvas>
            </div>
            <div id="listening" hidden>
              <span class="dot"></span><b id="timer">00:00</b
              ><canvas
                width="600"
                height="80"
                id="levels"
                aria-label="Microphone input level"
              ></canvas>
              <p id="partial" aria-live="polite"></p>
              <button class="stop" id="stop" data-icon="stop">
                Stop recording
              </button>
            </div>
          </section>
          <div id="prediction" class="strip" hidden></div>
          <section id="output" hidden>
            <div class="strip">
              <h2 id="results">Transcript</h2>
              <button id="flip" data-icon="text">Hinglish</button
              ><button id="edit" data-icon="edit">Edit</button>
            </div>
            <input
              type="search"
              id="search"
              placeholder="Find a word and jump to it"
              aria-label="Search transcript"
            />
            <div id="rows"></div>
          </section>
          <div id="status" role="status"></div>
          <div class="strip" id="extras">
            <button id="saveAudio" hidden data-icon="down">
              Save recording</button
            ><button id="attachAudio" hidden>Attach recording</button>
          </div>
        </section>
        <aside id="options">
          <h2 data-icon="settings">Settings</h2>
          <div class="strip" id="controls">
            <label id="languageLabel"
              >Spoken language<select id="language"></select></label
            ><span id="info"></span>
            <button class="primary" id="go" data-icon="voice">
              Transcribe
            </button>
          </div>
          <div class="strip" id="working" hidden>
            <div class="grow">
              <span id="task"></span><progress id="meter" max="1"></progress>
            </div>
            <button id="cancel">Cancel</button>
          </div>

          <div id="exportPanel">
            <h3>Export format</h3>
            <div id="formats"></div>
            <div class="strip actions">
              <button id="copy" data-icon="copy">Copy</button
              ><select id="format" aria-label="Export format">
                <option>TXT</option>
                <option>SRT</option>
                <option>VTT</option>
                <option>JSON</option></select
              ><button id="save" class="primary" data-icon="down">Export</button
              ><button id="insert" hidden data-icon="plus">Insert text</button>
            </div>
            <details id="cut">
              <summary>Audio edits</summary>
              <p>
                Choose a time range in seconds. Exports a new mono WAV at 16
                kHz.
              </p>
              <div class="strip">
                <label
                  >Start<input
                    id="from"
                    type="number"
                    min="0"
                    step=".01" /></label
                ><label
                  >End<input id="to" type="number" min="0" step=".01" /></label
                ><select aria-label="Audio edit" id="operation">
                  <option value="keep">Keep selection</option>
                  <option value="mute">Mute selection</option>
                  <option value="delete">Cut selection</option>
                  <option value="shorten">Shorten pauses</option></select
                ><button id="render" data-icon="down">Save WAV</button>
              </div>
            </details>
          </div>
        </aside>
      </div>
      <footer>
        <span data-icon="shield">Audio stays in this browser</span
        ><span id="storageInfo"></span>
      </footer>
    </div>
    <dialog id="librarySheet">
      <div class="strip">
        <h2>On this device</h2>
        <button
          class="square"
          data-icon="x"
          aria-label="Close library"
          id="dismiss"
        ></button>
      </div>
      <div id="phoneSessions"></div>
    </dialog>
    <dialog id="saveSheet">
      <form id="storeForm">
        <h2>Save on this device</h2>
        <p>
          Keep the audio or video and transcript in this browser. Clearing site
          data removes your saved sessions.
        </p>
        <label
          >Session name<input
            id="sessionName"
            required
            maxlength="100"
            autocomplete="off"
        /></label>
        <div class="strip">
          <button type="button" id="noSave">Cancel</button
          ><button class="primary" id="yesSave">Save</button>
        </div>
      </form>
    </dialog>
    <dialog id="manager">
      <div class="strip">
        <h2>Language models</h2>
        <button
          id="close"
          data-icon="x"
          class="square"
          aria-label="Close"
        ></button>
      </div>
      <p>
        Downloads come from Hugging Face. Languages in one pack share a
        download. Clearing site data removes saved packs.
      </p>
      <input
        id="filter"
        type="search"
        placeholder="Find a language"
        aria-label="Filter models"
      />
      <div id="packs"></div>
      <div id="packProgress" hidden>
        <progress id="bar" max="1"></progress><button id="abort">Cancel</button>
      </div>
      <small id="packStatus" role="status"></small>
      <a href="/voice/NOTICE" target="_blank" rel="noopener"
        >Model and license details</a
      >
    </dialog>
  `;
