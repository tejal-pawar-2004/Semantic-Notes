const API_URL = "http://127.0.0.1:8000";
let notesCount = 0;

// Character counter for textarea
document.getElementById("noteText").addEventListener("input", function () {
  document.getElementById("charCount").textContent = this.value.length;
});

// Show notification
function showNotification(message, type = "info") {
  const container = document.getElementById("notificationContainer");
  const notification = document.createElement("div");
  notification.className = `notification notification-${type}`;
  notification.innerHTML = `
                <i class="fas fa-${
                  type === "success"
                    ? "check-circle"
                    : type === "error"
                    ? "exclamation-circle"
                    : "info-circle"
                }"></i>
                <span>${message}</span>
            `;

  container.appendChild(notification);

  // Remove notification after 4 seconds
  setTimeout(() => {
    notification.style.opacity = "0";
    notification.style.transform = "translateX(100%)";
    setTimeout(() => {
      container.removeChild(notification);
    }, 300);
  }, 4000);
}

// Add note
async function addNote() {
  const text = document.getElementById("noteText").value.trim();

  if (!text) {
    showNotification("Note cannot be empty", "error");
    return;
  }

  try {
    showNotification("Adding note...", "info");

    const response = await fetch(`${API_URL}/notes/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      throw new Error("Failed to add note");
    }

    document.getElementById("noteText").value = "";
    document.getElementById("charCount").textContent = "0";
    showNotification("Note added successfully!", "success");
    loadNotes();
  } catch (error) {
    showNotification("Error adding note: " + error.message, "error");
    console.error("Error:", error);
  }
}

// Load all notes
async function loadNotes() {
  const container = document.getElementById("notesList");
  container.innerHTML = `
                <div class="loading">
                    <i class="fas fa-spinner"></i>
                    <p>Loading notes...</p>
                </div>
            `;

  try {
    const res = await fetch(`${API_URL}/notes/`);
    const data = await res.json();

    if (!data.notes || data.notes.length === 0) {
      container.innerHTML = `
                        <div class="empty-state">
                            <i class="fas fa-clipboard-list"></i>
                            <h3>No Notes Yet</h3>
                            <p>Add your first note using the form above.</p>
                        </div>
                    `;
      notesCount = 0;
      updateNoteCount();
      return;
    }

    container.innerHTML = "";
    notesCount = data.notes.length;
    updateNoteCount();

    data.notes.forEach((note) => {
      const noteElement = document.createElement("div");
      noteElement.className = "note-card";
      noteElement.innerHTML = `
                        <div class="note-text">${note.text}</div>
                        <div class="note-meta">
                            <div class="note-id">ID: ${note.id.substring(
                              0,
                              8
                            )}...</div>
                            <div>Added: ${new Date().toLocaleDateString()}</div>
                        </div>
                        <div class="note-actions">
                            <button class="btn btn-danger" onclick="deleteNote('${
                              note.id
                            }')">
                                <i class="fas fa-trash-alt"></i> Delete
                            </button>
                        </div>
                    `;
      container.appendChild(noteElement);
    });
  } catch (error) {
    container.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-exclamation-triangle"></i>
                        <h3>Error Loading Notes</h3>
                        <p>Could not connect to the server. Please try again.</p>
                    </div>
                `;
    console.error("Error:", error);
  }
}

// Search notes
async function searchNotes() {
  const q = document.getElementById("searchQuery").value.trim();
  const container = document.getElementById("searchResults");

  if (!q) {
    showNotification("Please enter search text", "error");
    return;
  }

  container.innerHTML = `
                <div class="loading">
                    <i class="fas fa-spinner"></i>
                    <p>Searching...</p>
                </div>
            `;

  try {
    const res = await fetch(
      `${API_URL}/notes/search/?q=${encodeURIComponent(q)}`
    );
    const data = await res.json();

    if (!data.results || data.results.length === 0) {
      container.innerHTML = `
                        <div class="empty-state">
                            <i class="fas fa-search"></i>
                            <h3>No Results Found</h3>
                            <p>Try a different search term.</p>
                        </div>
                    `;
      return;
    }

    container.innerHTML =
      "<h3 style='margin-bottom: 15px;'>Search Results:</h3>";

    data.results.forEach((item) => {
      const noteElement = document.createElement("div");
      noteElement.className = "note-card";
      noteElement.innerHTML = `
                        <div class="note-text">${item.text}</div>
                        <div class="note-meta">
                            <div class="note-id">ID: ${item.id.substring(
                              0,
                              8
                            )}...</div>
                            <div class="score-badge">Relevance: ${item.score.toFixed(
                              3
                            )}</div>
                        </div>
                        <div class="note-actions">
                            <button class="btn btn-danger" onclick="deleteNote('${
                              item.id
                            }')">
                                <i class="fas fa-trash-alt"></i> Delete
                            </button>
                        </div>
                    `;
      container.appendChild(noteElement);
    });
  } catch (error) {
    container.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-exclamation-triangle"></i>
                        <h3>Search Error</h3>
                        <p>Could not perform search. Please try again.</p>
                    </div>
                `;
    console.error("Error:", error);
  }
}

// Delete note
async function deleteNote(id) {
  if (!confirm("Are you sure you want to delete this note?")) {
    return;
  }

  try {
    const response = await fetch(`${API_URL}/notes/${id}`, {
      method: "DELETE",
    });

    if (response.ok) {
      showNotification("Note deleted successfully!", "success");
      loadNotes();

      // Clear search results if the deleted note was showing there
      document.getElementById("searchResults").innerHTML = "";
    } else {
      throw new Error("Failed to delete note");
    }
  } catch (error) {
    showNotification("Error deleting note: " + error.message, "error");
    console.error("Error:", error);
  }
}

// Update note count in footer
function updateNoteCount() {
  document.getElementById("noteCount").textContent = notesCount;
}

// Load notes on page load
document.addEventListener("DOMContentLoaded", loadNotes);

// Allow pressing Enter to add note
document.getElementById("noteText").addEventListener("keydown", function (e) {
  if (e.ctrlKey && e.key === "Enter") {
    addNote();
  }
});

// Allow pressing Enter to search
document
  .getElementById("searchQuery")
  .addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      searchNotes();
    }
  });
