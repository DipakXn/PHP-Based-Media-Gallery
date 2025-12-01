// Media Gallery Application - Fixed Version
class MediaGallery {
    constructor() {
        this.images = [];
        this.albums = [];
        this.selectedImages = new Set();
        this.currentLightboxIndex = 0;
        this.filteredImages = [];
        this.currentFilter = '';
        this.currentAlbum = '';
        this.pendingFiles = [];
        
        this.init();
    }

    init() {
        this.initEventListeners();
        this.fetchAlbums(() => {
            this.fetchImages();
        });
        this.initDragDrop();
    }

    // Removed: loadSampleData. All data is now loaded from backend.

    fetchAlbums(callback) {
        console.log('Fetching albums...');
        return $.get('gallery_backend.php', { action: 'get_albums' }, (res) => {
            this.albums = res.albums || [];
            console.log('Albums fetched:', this.albums);
            this.renderAlbums();
            if (callback) callback();
        }, 'json');
    }

    fetchImages() {
        const params = { action: 'get_images' };
        console.log('Fetching images with currentAlbum:', this.currentAlbum, 'params:', params);
        if (this.currentAlbum) params.album_id = this.currentAlbum;
        if (this.currentFilter) params.search = this.currentFilter;
        $.get('gallery_backend.php', params, (res) => {
            this.images = res.images || [];
            console.log('Images fetched:', this.images);
            this.applyFilters();
            this.renderImages();
        }, 'json');
    }

    initEventListeners() {
        // Upload buttons - Fixed event handlers
        $(document).on('click', '#uploadBtn, #emptyUploadBtn', (e) => {
            e.preventDefault();
            this.showUploadModal();
        });
        
        // File selection - Fixed
        $(document).on('click', '#selectFilesBtn', (e) => {
            e.preventDefault();
            $('#fileInput').click();
        });
        
        $(document).on('change', '#fileInput', (e) => {
            this.handleFileSelection(e);
        });
        
        $(document).on('click', '#startUploadBtn', (e) => {
            e.preventDefault();
            this.startUpload();
        });

        // Search functionality - Fixed
        $(document).on('input', '#searchInput', (e) => {
            this.handleSearch(e.target.value);
        });
        
        // Album filter - removed from here, will be set in renderAlbums for proper re-binding

        // Album management - Fixed
        $(document).on('click', '#createAlbumBtn', (e) => {
            e.preventDefault();
            this.showCreateAlbumModal();
        });
        
        $(document).on('click', '#createAlbumSaveBtn', (e) => {
            e.preventDefault();
            this.createAlbum();
        });

        // Bulk actions - Fixed
        $(document).on('click', '#selectAllBtn', (e) => {
            e.preventDefault();
            this.selectAllImages();
        });
        
        $(document).on('click', '#deselectAllBtn', (e) => {
            e.preventDefault();
            this.deselectAllImages();
        });
        
        $(document).on('click', '#bulkDeleteBtn', (e) => {
            e.preventDefault();
            this.bulkDeleteImages();
        });
        
        $(document).on('click', '#bulkMoveBtn', (e) => {
            e.preventDefault();
            this.showMoveAlbumModal();
        });
        
        $(document).on('click', '#moveAlbumSaveBtn', (e) => {
            e.preventDefault();
            this.moveImagesToAlbum();
        });

        // Lightbox navigation - Fixed
        $(document).on('click', '#lightboxPrev', (e) => {
            e.preventDefault();
            this.navigateLightbox(-1);
        });
        
        $(document).on('click', '#lightboxNext', (e) => {
            e.preventDefault();
            this.navigateLightbox(1);
        });
        
        // Keyboard shortcuts
        $(document).on('keydown', (e) => this.handleKeyboardShortcuts(e));

        // Upload drag and drop
        this.initUploadDragDrop();
    }

    initUploadDragDrop() {
        $(document).on('dragover dragenter', '#uploadArea', (e) => {
            e.preventDefault();
            $('.upload-drop-zone').addClass('dragover');
        });

        $(document).on('dragleave drop', '#uploadArea', (e) => {
            e.preventDefault();
            $('.upload-drop-zone').removeClass('dragover');
        });

        $(document).on('drop', '#uploadArea', (e) => {
            e.preventDefault();
            const files = e.originalEvent.dataTransfer.files;
            this.handleFiles(Array.from(files));
        });

        // Removed click handler on '#selectFilesBtn' because label with for attribute handles file input click natively
        // $(document).off('click', '#selectFilesBtn');

        // Removed click handler on '.upload-drop-zone' to prevent infinite recursion causing maximum call stack size exceeded error
        // $(document).off('click', '.upload-drop-zone');
    }

    initDragDrop() {
        // Initialize sortable after images are rendered
        setTimeout(() => {
            if ($.fn.sortable) {
                $('#imageGrid').sortable({
                    items: '.image-item',
                    placeholder: 'ui-sortable-placeholder',
                    tolerance: 'pointer',
                    update: (event, ui) => {
                        this.updateImageOrder();
                    }
                });
            }
        }, 500);
    }

    showUploadModal() {
        const uploadModal = new bootstrap.Modal(document.getElementById('uploadModal'));
        uploadModal.show();
        $('#uploadPreview').empty();
        $('#fileInput').val('');
        this.pendingFiles = [];
    }

    handleFileSelection(e) {
        const files = Array.from(e.target.files);
        this.handleFiles(files);
    }

    handleFiles(files) {
        $('#uploadPreview').empty();
        this.pendingFiles = [];
        
        files.forEach((file, index) => {
            if (this.validateFile(file)) {
                this.pendingFiles.push(file);
                this.createUploadPreview(file, index);
            }
        });
    }

    validateFile(file) {
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
        const maxSize = 10 * 1024 * 1024; // 10MB

        if (!allowedTypes.includes(file.type)) {
            this.showToast('Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed.', 'error');
            return false;
        }

        if (file.size > maxSize) {
            this.showToast('File too large. Maximum size is 10MB.', 'error');
            return false;
        }

        return true;
    }

    createUploadPreview(file, index) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const previewHtml = `
                <div class="upload-preview-item" data-index="${index}">
                    <img src="${e.target.result}" alt="Preview" class="upload-preview-thumbnail">
                    <div class="upload-preview-info">
                        <div class="upload-preview-name">${file.name}</div>
                        <div class="upload-preview-size">${this.formatFileSize(file.size)}</div>
                        <div class="upload-progress" style="display: none;">
                            <div class="progress">
                                <div class="progress-bar" style="width: 0%"></div>
                            </div>
                        </div>
                    </div>
                    <button class="btn btn-outline-danger btn-sm" onclick="gallery.removeUploadPreview(${index})">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            `;
            $('#uploadPreview').append(previewHtml);
        };
        reader.readAsDataURL(file);
    }

    removeUploadPreview(index) {
        $(`.upload-preview-item[data-index="${index}"]`).remove();
        // Remove from pending files
        this.pendingFiles.splice(index, 1);
    }

    startUpload() {
        if (this.pendingFiles.length === 0) {
            this.showToast('No files selected for upload.', 'warning');
            return;
        }
        let albumId = $('#albumFilter').val();
        if (!albumId) {
            albumId = null;
        } else {
            albumId = parseInt(albumId);
        }
        let uploaded = 0;
        let failed = 0;
        this.pendingFiles.forEach((file, idx) => {
            const formData = new FormData();
            formData.append('action', 'upload_image');
            formData.append('file', file);
            if (albumId !== null) formData.append('album_id', albumId);
            formData.append('title', file.name.replace(/\.[^/.]+$/, ""));
            const $previewItem = $(`.upload-preview-item[data-index="${idx}"]`);
            const $progressBar = $previewItem.find('.upload-progress');
            const $progressBarInner = $progressBar.find('.progress-bar');
            $progressBar.show();
            $.ajax({
                url: 'gallery_backend.php',
                type: 'POST',
                data: formData,
                processData: false,
                contentType: false,
                xhr: () => {
                    const xhr = new window.XMLHttpRequest();
                    xhr.upload.addEventListener('progress', (e) => {
                        if (e.lengthComputable) {
                            const percent = (e.loaded / e.total) * 100;
                            $progressBarInner.css('width', percent + '%');
                        }
                    });
                    return xhr;
                },
                success: (res) => {
                    if (res.success) {
                        uploaded++;
                        $progressBarInner.css('width', '100%');
                    } else {
                        failed++;
                        this.showToast(res.error ? 'Upload failed: ' + res.error : 'Upload failed', 'error');
                        $progressBar.hide();
                    }
                    if (uploaded + failed === this.pendingFiles.length) {
                        if (uploaded > 0) {
                            this.showToast('Images uploaded successfully!', 'success');
                        }
                        $('.modal').modal('hide');
                        this.fetchAlbums();
                        this.fetchImages();
                    }
                },
                error: (xhr) => {
                    failed++;
                    let msg = 'Upload failed';
                    if (xhr && xhr.responseText) {
                        try {
                            const json = JSON.parse(xhr.responseText);
                            if (json.error) msg = 'Upload failed: ' + json.error;
                        } catch (e) {}
                    }
                    this.showToast(msg, 'error');
                    $progressBar.hide();
                    if (uploaded + failed === this.pendingFiles.length) {
                        $('.modal').modal('hide');
                        this.fetchAlbums();
                        this.fetchImages();
                    }
                }
            });
        });
    }

    // Removed simulateFileUpload and addNewImage. Upload is now handled by AJAX in startUpload.

    renderImages() {
        const $grid = $('#imageGrid');
        const $emptyState = $('#emptyState');
        
        if (this.filteredImages.length === 0) {
            $grid.hide();
            $emptyState.show();
            return;
        }
        
        $grid.show();
        $emptyState.hide();
        
        $grid.empty();
        
        this.filteredImages.forEach((image, index) => {
            const albumName = this.getAlbumName(image.album_id);
            const isSelected = this.selectedImages.has(image.id);
            
            const imageHtml = `
                <div class="image-item ${isSelected ? 'selected' : ''}" data-id="${image.id}" data-index="${index}">
                    <div class="image-thumbnail">
                        <img src="${image.thumbnail_path}" alt="${image.title}" loading="lazy">
                        <div class="image-checkbox">
                            <input type="checkbox" class="form-check-input image-select" ${isSelected ? 'checked' : ''} data-id="${image.id}">
                        </div>
                        <div class="image-actions">
                            <div class="dropdown">
                                <button class="action-btn" type="button" data-bs-toggle="dropdown">
                                    <i class="fas fa-ellipsis-v"></i>
                                </button>
                                <ul class="dropdown-menu dropdown-menu-end">
                                    <li><a class="dropdown-item edit-image" href="#" data-id="${image.id}"><i class="fas fa-edit me-2"></i>Rename</a></li>
                                    <li><a class="dropdown-item download-image" href="#" data-id="${image.id}"><i class="fas fa-download me-2"></i>Download</a></li>
                                    <li><hr class="dropdown-divider"></li>
                                    <li><a class="dropdown-item text-danger delete-image" href="#" data-id="${image.id}"><i class="fas fa-trash me-2"></i>Delete</a></li>
                                </ul>
                            </div>
                        </div>
                    </div>
                    <div class="image-info">
                        <div class="image-title" title="${image.title}">${image.title}</div>
                        <div class="image-meta">
                            <span class="file-size">${this.formatFileSize(image.file_size)}</span>
                            <span class="album-name">${albumName || 'No Album'}</span>
                        </div>
                    </div>
                </div>
            `;
            
            $grid.append(imageHtml);
        });
        
        this.attachImageEvents();
        this.initDragDrop();
    }

    attachImageEvents() {
        // Image click for lightbox - Fixed
        $(document).off('click', '.image-thumbnail img').on('click', '.image-thumbnail img', (e) => {
            e.stopPropagation();
            const imageId = parseInt($(e.target).closest('.image-item').data('id'));
            this.openLightbox(imageId);
        });
        
        // Checkbox selection - Fixed
        $(document).off('change', '.image-select').on('change', '.image-select', (e) => {
            e.stopPropagation();
            const imageId = parseInt($(e.target).data('id'));
            this.toggleImageSelection(imageId);
        });
        
        // Image action buttons - Fixed
        $(document).off('click', '.edit-image').on('click', '.edit-image', (e) => {
            e.preventDefault();
            const imageId = parseInt($(e.target).data('id'));
            this.editImage(imageId);
        });
        
        $(document).off('click', '.delete-image').on('click', '.delete-image', (e) => {
            e.preventDefault();
            const imageId = parseInt($(e.target).data('id'));
            this.deleteImage(imageId);
        });
        
        $(document).off('click', '.download-image').on('click', '.download-image', (e) => {
            e.preventDefault();
            const imageId = parseInt($(e.target).data('id'));
            this.downloadImage(imageId);
        });
    }

    openLightbox(imageId) {
        const imageIndex = this.filteredImages.findIndex(img => img.id === imageId);
        if (imageIndex === -1) return;
        
        this.currentLightboxIndex = imageIndex;
        this.updateLightbox();
        
        const lightboxModal = new bootstrap.Modal(document.getElementById('lightboxModal'));
        lightboxModal.show();
    }

    updateLightbox() {
        const image = this.filteredImages[this.currentLightboxIndex];
        if (!image) return;
        
        $('#lightboxImage').attr('src', image.full_path);
        $('#lightboxTitle').text(image.title);
        $('#lightboxMeta').text(`${image.filename} • ${this.formatFileSize(image.file_size)} • ${this.formatDate(image.upload_date)}`);
        $('#lightboxCounter').text(`${this.currentLightboxIndex + 1} of ${this.filteredImages.length}`);
        
        // Update navigation visibility
        $('#lightboxPrev').toggle(this.currentLightboxIndex > 0);
        $('#lightboxNext').toggle(this.currentLightboxIndex < this.filteredImages.length - 1);
    }

    navigateLightbox(direction) {
        const newIndex = this.currentLightboxIndex + direction;
        if (newIndex >= 0 && newIndex < this.filteredImages.length) {
            this.currentLightboxIndex = newIndex;
            this.updateLightbox();
        }
    }

    toggleImageSelection(imageId) {
        if (this.selectedImages.has(imageId)) {
            this.selectedImages.delete(imageId);
            $(`.image-item[data-id="${imageId}"]`).removeClass('selected');
            $(`.image-select[data-id="${imageId}"]`).prop('checked', false);
        } else {
            this.selectedImages.add(imageId);
            $(`.image-item[data-id="${imageId}"]`).addClass('selected');
            $(`.image-select[data-id="${imageId}"]`).prop('checked', true);
        }
        
        this.updateBulkActions();
    }

    selectAllImages() {
        this.filteredImages.forEach(image => {
            this.selectedImages.add(image.id);
            $(`.image-item[data-id="${image.id}"]`).addClass('selected');
            $(`.image-select[data-id="${image.id}"]`).prop('checked', true);
        });
        this.updateBulkActions();
    }

    deselectAllImages() {
        this.selectedImages.clear();
        $('.image-item').removeClass('selected');
        $('.image-select').prop('checked', false);
        this.updateBulkActions();
    }

    updateBulkActions() {
        const count = this.selectedImages.size;
        const $bulkActions = $('#bulkActions');
        
        if (count > 0) {
            $bulkActions.show();
            $('.selected-count').text(`${count} item${count > 1 ? 's' : ''} selected`);
        } else {
            $bulkActions.hide();
        }
    }

    renderAlbums() {
        const $albumList = $('#albumList');
        const $albumFilter = $('#albumFilter');
        const $moveAlbumSelect = $('#moveAlbumSelect');
        
        $albumList.empty();
        $albumFilter.empty();
        $moveAlbumSelect.empty();
        
        $albumFilter.append('<option value="">All Albums</option>');
        $moveAlbumSelect.append('<option value="">No Album</option>');
        
        this.albums.forEach(album => {
            const albumHtml = `
                <div class="album-item" data-id="${album.id}">
                    <span class="album-name">${album.name}</span>
                    <span class="album-count">${album.image_count}</span>
                </div>
            `;
            
            $albumList.append(albumHtml);
            $albumFilter.append(`<option value="${album.id}">${album.name}</option>`);
            $moveAlbumSelect.append(`<option value="${album.id}">${album.name}</option>`);
        });
        
        // Album click events - Fixed
        $(document).off('click', '.album-item').on('click', '.album-item', (e) => {
            const albumId = $(e.target).closest('.album-item').data('id');
            this.filterByAlbum(albumId.toString());
        });
        // Album filter dropdown change event (ensure sync)
        $(document).off('change', '#albumFilter').on('change', '#albumFilter', (e) => {
            this.filterByAlbum(e.target.value);
        });
    }

    showCreateAlbumModal() {
        $('#albumNameInput').val('');
        const createAlbumModal = new bootstrap.Modal(document.getElementById('createAlbumModal'));
        createAlbumModal.show();
    }

    createAlbum() {
        const name = $('#albumNameInput').val().trim();
        if (!name) {
            this.showToast('Album name is required.', 'error');
            return;
        }
        $.post('gallery_backend.php', { action: 'create_album', name }, (res) => {
            if (res.success) {
                this.showToast('Album created successfully!', 'success');
                bootstrap.Modal.getInstance(document.getElementById('createAlbumModal')).hide();
                this.fetchAlbums();
            } else {
                this.showToast(res.error || 'Failed to create album', 'error');
            }
        }, 'json');
    }

    showMoveAlbumModal() {
        if (this.selectedImages.size === 0) {
            this.showToast('Please select images first.', 'warning');
            return;
        }
        
        const moveAlbumModal = new bootstrap.Modal(document.getElementById('moveAlbumModal'));
        moveAlbumModal.show();
    }

    async moveImagesToAlbum() {
        const albumId = parseInt($('#moveAlbumSelect').val()) || null;
        const selectedIds = Array.from(this.selectedImages);
        
        if (selectedIds.length === 0) {
            this.showToast('Please select images first.', 'warning');
            return;
        }
        
        try {
            const res = await $.post('gallery_backend.php', { action: 'move_images', album_id: albumId, ids: selectedIds });
            if (res.success) {
                selectedIds.forEach(imageId => {
                    const image = this.images.find(img => img.id === imageId);
                    if (image) {
                        image.album_id = albumId;
                    }
                });
                this.updateAlbumCounts();
                this.renderAlbums();
                this.renderImages();
                this.deselectAllImages();
                
                await this.fetchAlbums();
                const updatedAlbumName = albumId ? this.getAlbumName(albumId) : 'No Album';
                this.showToast(`Moved ${selectedIds.length} image${selectedIds.length > 1 ? 's' : ''} to ${updatedAlbumName}`, 'success');
                bootstrap.Modal.getInstance(document.getElementById('moveAlbumModal')).hide();
            } else {
                this.showToast(res.error || 'Failed to move images', 'error');
            }
        } catch (e) {
            this.showToast('Failed to move images', 'error');
        }
    }

    bulkDeleteImages() {
        if (this.selectedImages.size === 0) {
            this.showToast('Please select images first.', 'warning');
            return;
        }
        
        const count = this.selectedImages.size;
        if (confirm(`Are you sure you want to delete ${count} image${count > 1 ? 's' : ''}? This action cannot be undone.`)) {
            const selectedIds = Array.from(this.selectedImages);
            
            $.post('gallery_backend.php', { action: 'delete_image', id: selectedIds[0] }, (res) => {
                if (res.success) {
                    selectedIds.forEach(imageId => {
                        this.images = this.images.filter(img => img.id !== imageId);
                    });
                    this.selectedImages.clear();
                    this.updateAlbumCounts();
                    this.applyFilters();
                    this.renderAlbums();
                    this.renderImages();
                    this.showToast(`Deleted ${count} image${count > 1 ? 's' : ''}`, 'success');
                } else {
                    this.showToast(res.error || 'Failed to delete images', 'error');
                }
            }, 'json').fail(() => {
                this.showToast('Failed to delete images', 'error');
            });
        }
    }

    deleteImage(imageId) {
        if (confirm('Are you sure you want to delete this image? This action cannot be undone.')) {
            $.post('gallery_backend.php', { action: 'delete_image', id: imageId }, (res) => {
                if (res.success) {
                    this.images = this.images.filter(img => img.id !== imageId);
                    this.selectedImages.delete(imageId);
                    this.updateAlbumCounts();
                    this.applyFilters();
                    this.renderAlbums();
                    this.renderImages();
                    this.showToast('Image deleted successfully!', 'success');
                } else {
                    this.showToast(res.error || 'Failed to delete image', 'error');
                }
            }, 'json').fail(() => {
                this.showToast('Failed to delete image', 'error');
            });
        }
    }

    editImage(imageId) {
        const image = this.images.find(img => img.id === imageId);
        if (!image) return;
        
        const newTitle = prompt('Enter new title:', image.title);
        if (newTitle && newTitle.trim()) {
            image.title = newTitle.trim();
            this.renderImages();
            this.showToast('Image renamed successfully!', 'success');
        }
    }

    downloadImage(imageId) {
        const image = this.images.find(img => img.id === imageId);
        if (!image) return;
        
        // Create download link
        const link = document.createElement('a');
        link.href = image.full_path;
        link.download = image.filename;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        this.showToast('Download started!', 'success');
    }

    handleSearch(query) {
        this.currentFilter = query.toLowerCase().trim();
        this.applyFilters();
    }

    filterByAlbum(albumId) {
        this.currentAlbum = albumId;
        this.applyFilters();
        // Sync dropdown and album list
        $('#albumFilter').val(albumId);
        $('.album-item').removeClass('active');
        if (albumId) {
            $(`.album-item[data-id="${albumId}"]`).addClass('active');
        }
    }

    applyFilters() {
        console.log('Applying filters with currentAlbum:', this.currentAlbum, 'currentFilter:', this.currentFilter);
        console.log('Images before filtering:', this.images);
        this.filteredImages = this.images.filter(image => {
            const matchesSearch = !this.currentFilter || 
                image.title.toLowerCase().includes(this.currentFilter) ||
                image.filename.toLowerCase().includes(this.currentFilter);
                
            const matchesAlbum = !this.currentAlbum || 
                image.album_id == this.currentAlbum;  // changed from === to ==
                
            return matchesSearch && matchesAlbum;
        });
        console.log('Filtered images:', this.filteredImages);
        
        // Sort by display order
        this.filteredImages.sort((a, b) => a.display_order - b.display_order);
        
        this.renderImages();
    }

    updateImageOrder() {
        const $items = $('#imageGrid .image-item');
        $items.each((index, element) => {
            const imageId = parseInt($(element).data('id'));
            const image = this.images.find(img => img.id === imageId);
            if (image) {
                image.display_order = index + 1;
            }
        });
        
        this.showToast('Image order updated!', 'success');
    }

    updateAlbumCounts() {
        this.albums.forEach(album => {
            album.image_count = this.images.filter(img => img.album_id === album.id).length;
        });
    }

    getAlbumName(albumId) {
        console.log('Getting album name for id:', albumId);
        console.log('Available albums:', this.albums.map(a => ({id: a.id, name: a.name})));
        const album = this.albums.find(a => String(a.id) === String(albumId));
        console.log('Found album:', album);
        return album ? album.name : null;
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    handleKeyboardShortcuts(e) {
        if ($('.modal.show').length > 0) {
            if (e.key === 'Escape') {
                $('.modal.show').each(function() {
                    bootstrap.Modal.getInstance(this).hide();
                });
            } else if ($('#lightboxModal').hasClass('show')) {
                if (e.key === 'ArrowLeft') {
                    this.navigateLightbox(-1);
                } else if (e.key === 'ArrowRight') {
                    this.navigateLightbox(1);
                }
            }
        } else {
            if (e.ctrlKey || e.metaKey) {
                if (e.key === 'a') {
                    e.preventDefault();
                    this.selectAllImages();
                } else if (e.key === 'd') {
                    e.preventDefault();
                    this.deselectAllImages();
                }
            }
        }
    }

    showToast(message, type = 'info') {
        const toastId = 'toast-' + Date.now();
        const iconClass = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        }[type] || 'fa-info-circle';
        
        const toastHtml = `
            <div class="toast toast-${type}" role="alert" id="${toastId}">
                <div class="toast-header">
                    <i class="fas ${iconClass} me-2"></i>
                    <strong class="me-auto">Media Gallery</strong>
                    <button type="button" class="btn-close" data-bs-dismiss="toast"></button>
                </div>
                <div class="toast-body">
                    ${message}
                </div>
            </div>
        `;
        
        $('#toastContainer').append(toastHtml);
        
        const toast = new bootstrap.Toast(document.getElementById(toastId), {
            autohide: true,
            delay: 5000
        });
        
        toast.show();
        
        // Remove from DOM after hiding
        $(`#${toastId}`).on('hidden.bs.toast', function() {
            $(this).remove();
        });
    }
}

// Initialize the gallery when the page loads
let gallery;

$(document).ready(function() {
    gallery = new MediaGallery();
});