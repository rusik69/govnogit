/**
 * Commit History Frontend Functions
 * Extracted JavaScript functions for commit history and diff viewer functionality
 * This file contains the core logic that can be tested independently
 */

// Commit history functions
async function loadCommitHistory(page = 0, limit = commitsPerPage) {
    if (isLoadingCommits) return;
    
    isLoadingCommits = true;
    const offset = page * limit;
    
    try {
        const response = await fetch(`/api/repositories/${repositoryId}/commits?limit=${limit}&offset=${offset}`, {
            headers: {
                'Authorization': `Bearer ${getAuthToken()}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to load commit history');
        }
        
        const data = await response.json();
        renderCommitHistory(data);
        updatePagination(data);
        
    } catch (error) {
        console.error('Error loading commit history:', error);
        showNotification('Failed to load commit history: ' + error.message);
    } finally {
        isLoadingCommits = false;
    }
}

function renderCommitHistory(data) {
    const commitsList = document.getElementById('commits-list');
    const commitsCount = document.getElementById('commits-count');
    
    // Update total count
    totalCommits = data.total;
    commitsCount.textContent = `${totalCommits} total commits`;
    
    if (data.commits.length === 0) {
        commitsList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📝</div>
                <p>No commits yet</p>
                <p class="empty-hint">Start by creating your first commit</p>
            </div>
        `;
        return;
    }
    
    commitsList.innerHTML = data.commits.map(commit => `
        <div class="commit-item" data-commit-hash="${commit.hash}">
            <div class="commit-info">
                <div class="commit-message" title="${escapeHtml(commit.message)}">${escapeHtml(commit.message)}</div>
                <div class="commit-meta">
                    <span class="commit-author">
                        <span class="author-icon">👤</span>
                        ${escapeHtml(commit.author)}
                    </span>
                    <span class="commit-date">
                        <span class="date-icon">📅</span>
                        ${formatDate(commit.timestamp)}
                    </span>
                    <span class="commit-hash" onclick="copyCommitHash('${commit.hash}')">
                        <span class="hash-icon">🔗</span>
                        ${commit.hash.substring(0, 7)}
                    </span>
                </div>
            </div>
            <div class="commit-actions">
                <button class="btn btn-sm btn-outline" onclick="viewCommitDiff('${commit.hash}')">
                    <span class="btn-icon">📄</span>
                    Diff
                </button>
                <a href="/repositories/${repositoryId}/commit/${commit.hash}" class="btn btn-sm btn-primary">
                    <span class="btn-icon">👁️</span>
                    View
                </a>
            </div>
        </div>
    `).join('');
}

function updatePagination(data) {
    const pagination = document.getElementById('commits-pagination');
    const paginationInfo = document.getElementById('pagination-info');
    const prevButton = document.getElementById('prev-page');
    const nextButton = document.getElementById('next-page');
    const pageNumbers = document.getElementById('page-numbers');
    
    if (totalCommits <= commitsPerPage) {
        pagination.style.display = 'none';
        return;
    }
    
    pagination.style.display = 'flex';
    
    const startIndex = (currentCommitPage * commitsPerPage) + 1;
    const endIndex = Math.min(startIndex + data.commits.length - 1, totalCommits);
    
    paginationInfo.textContent = `Showing commits ${startIndex}-${endIndex} of ${totalCommits}`;
    
    // Update buttons
    prevButton.disabled = currentCommitPage === 0;
    nextButton.disabled = !data.has_more;
    
    // Generate page numbers
    const totalPages = Math.ceil(totalCommits / commitsPerPage);
    const maxVisiblePages = 5;
    let startPage = Math.max(0, currentCommitPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages - 1, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage < maxVisiblePages - 1) {
        startPage = Math.max(0, endPage - maxVisiblePages + 1);
    }
    
    let pageNumbersHTML = '';
    for (let i = startPage; i <= endPage; i++) {
        const isActive = i === currentCommitPage;
        pageNumbersHTML += `
            <button class="page-number ${isActive ? 'active' : ''}" 
                    onclick="loadCommitPage(${i})" 
                    ${isActive ? 'disabled' : ''}>
                ${i + 1}
            </button>
        `;
    }
    
    pageNumbers.innerHTML = pageNumbersHTML;
}

function loadCommitPage(pageOrDirection) {
    if (typeof pageOrDirection === 'number') {
        currentCommitPage = pageOrDirection;
    } else if (pageOrDirection === 'prev' && currentCommitPage > 0) {
        currentCommitPage--;
    } else if (pageOrDirection === 'next') {
        currentCommitPage++;
    } else {
        return;
    }
    
    loadCommitHistory(currentCommitPage, commitsPerPage);
}

function changeCommitsPerPage(newLimit) {
    commitsPerPage = parseInt(newLimit);
    currentCommitPage = 0;
    loadCommitHistory(currentCommitPage, commitsPerPage);
}

// Commit diff functions
async function viewCommitDiff(commitHash) {
    showCommitDiffModal();
    
    // Reset modal content
    document.getElementById('commit-diff-title').textContent = `Commit ${commitHash.substring(0, 7)}`;
    document.getElementById('commit-diff-meta').innerHTML = '';
    document.getElementById('diff-stats').innerHTML = '';
    document.getElementById('diff-loading').style.display = 'block';
    document.getElementById('commit-diff-content').style.display = 'none';
    
    try {
        // Load commit details and diff in parallel
        const [commitResponse, diffResponse] = await Promise.all([
            fetch(`/api/repositories/${repositoryId}/commit/${commitHash}`, {
                headers: { 'Authorization': `Bearer ${getAuthToken()}` }
            }),
            fetch(`/api/repositories/${repositoryId}/commit/${commitHash}/diff`, {
                headers: { 'Authorization': `Bearer ${getAuthToken()}` }
            })
        ]);
        
        if (!commitResponse.ok || !diffResponse.ok) {
            throw new Error('Failed to load commit data');
        }
        
        const commit = await commitResponse.json();
        const diffData = await diffResponse.json();
        
        renderCommitDiff(commit, diffData);
        
    } catch (error) {
        console.error('Error loading commit diff:', error);
        document.getElementById('diff-loading').innerHTML = `<div class="error">Error loading commit diff: ${error.message}</div>`;
    }
}

function renderCommitDiff(commit, diffData) {
    // Update modal header
    document.getElementById('commit-diff-title').textContent = commit.message;
    document.getElementById('commit-diff-meta').innerHTML = `
        <div class="commit-meta-detail">
            <span class="commit-hash">${commit.hash}</span>
            <span class="commit-author">${escapeHtml(commit.author)}</span>
            <span class="commit-date">${formatDate(commit.timestamp)}</span>
        </div>
    `;
    
    // Calculate diff stats
    const diff = diffData.diff;
    const totalFiles = diff.files.length;
    let addedLines = 0;
    let removedLines = 0;
    
    diff.files.forEach(file => {
        file.hunks.forEach(hunk => {
            hunk.lines.forEach(line => {
                if (line.type === 'added') addedLines++;
                else if (line.type === 'removed') removedLines++;
            });
        });
    });
    
    document.getElementById('diff-stats').innerHTML = `
        <div class="diff-summary">
            <span class="files-changed">${totalFiles} file${totalFiles !== 1 ? 's' : ''} changed</span>
            <span class="lines-added">+${addedLines}</span>
            <span class="lines-removed">-${removedLines}</span>
        </div>
    `;
    
    // Render file diffs
    const diffContent = document.getElementById('commit-diff-content');
    diffContent.innerHTML = diff.files.map(file => renderFileDiff(file)).join('');
    
    // Hide loading and show content
    document.getElementById('diff-loading').style.display = 'none';
    diffContent.style.display = 'block';
}

function renderFileDiff(file) {
    const statusIcon = {
        'added': '➕',
        'modified': '📝',
        'deleted': '➖',
        'renamed': '📝'
    }[file.status] || '📝';
    
    const statusClass = file.status;
    const fileName = file.old_path && file.old_path !== file.path ? 
        `${file.old_path} → ${file.path}` : file.path;
    
    if (file.is_binary) {
        return `
            <div class="file-diff binary-file">
                <div class="file-diff-header">
                    <span class="file-status ${statusClass}">${statusIcon}</span>
                    <span class="file-path">${escapeHtml(fileName)}</span>
                    <span class="binary-notice">Binary file</span>
                </div>
            </div>
        `;
    }
    
    const hunksHTML = file.hunks.map(hunk => renderDiffHunk(hunk)).join('');
    
    return `
        <div class="file-diff">
            <div class="file-diff-header">
                <span class="file-status ${statusClass}">${statusIcon}</span>
                <span class="file-path">${escapeHtml(fileName)}</span>
            </div>
            <div class="file-diff-content">
                ${hunksHTML}
            </div>
        </div>
    `;
}

function renderDiffHunk(hunk) {
    const linesHTML = hunk.lines.map(line => {
        const lineClass = line.type === 'added' ? 'added' : 
                         line.type === 'removed' ? 'removed' : 'context';
        const linePrefix = line.type === 'added' ? '+' : 
                          line.type === 'removed' ? '-' : ' ';
        
        return `
            <div class="diff-line ${lineClass}">
                <span class="line-numbers">
                    <span class="old-line">${line.old_num || ''}</span>
                    <span class="new-line">${line.new_num || ''}</span>
                </span>
                <span class="line-prefix">${linePrefix}</span>
                <span class="line-content">${escapeHtml(line.content)}</span>
            </div>
        `;
    }).join('');
    
    return `
        <div class="diff-hunk">
            <div class="hunk-header">
                @@ -${hunk.old_start},${hunk.old_lines} +${hunk.new_start},${hunk.new_lines} @@
            </div>
            <div class="hunk-lines">
                ${linesHTML}
            </div>
        </div>
    `;
}

// Utility functions
function copyCommitHash(hash) {
    navigator.clipboard.writeText(hash).then(() => {
        showNotification('Commit hash copied to clipboard!');
    }).catch(() => {
        showNotification('Failed to copy commit hash');
    });
}

function showCommitDiffModal() {
    document.getElementById('commit-diff-modal').style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeCommitDiffModal() {
    document.getElementById('commit-diff-modal').style.display = 'none';
    document.body.style.overflow = 'auto';
}

function toggleWhitespace() {
    const showWhitespace = document.getElementById('show-whitespace').checked;
    const diffContent = document.getElementById('commit-diff-content');
    
    if (showWhitespace) {
        diffContent.classList.add('show-whitespace');
    } else {
        diffContent.classList.remove('show-whitespace');
    }
}

function toggleWordWrap() {
    const wordWrap = document.getElementById('word-wrap').checked;
    const diffContent = document.getElementById('commit-diff-content');
    
    if (wordWrap) {
        diffContent.classList.add('word-wrap');
    } else {
        diffContent.classList.remove('word-wrap');
    }
}

function formatDate(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// HTML escape function for security
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Export functions for testing (only in test environment)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        loadCommitHistory,
        renderCommitHistory,
        updatePagination,
        loadCommitPage,
        changeCommitsPerPage,
        viewCommitDiff,
        renderCommitDiff,
        renderFileDiff,
        renderDiffHunk,
        copyCommitHash,
        showCommitDiffModal,
        closeCommitDiffModal,
        toggleWhitespace,
        toggleWordWrap,
        formatDate,
        escapeHtml
    };
}