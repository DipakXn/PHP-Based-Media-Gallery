<?php
// gallery_backend.php - Fixed version for album filtering issue
// Core PHP backend for Media Gallery using MySQL

// Database connection settings
$host = 'localhost';
$user = 'root';
$pass = '';
$db = 'media_gallery';

$conn = new mysqli($host, $user, $pass, $db);
if ($conn->connect_error) {
    die(json_encode(['error' => 'Database connection failed: ' . $conn->connect_error]));
}

// Helper: send JSON response
function send_json($data) {
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}

$action = $_POST['action'] ?? $_GET['action'] ?? '';

switch ($action) {
    case 'get_albums':
        $albums = [];
        $result = $conn->query('SELECT *, (SELECT COUNT(*) FROM images WHERE album_id=albums.id) as image_count FROM albums ORDER BY name');
        if (!$result) send_json(['error' => 'SQL error: ' . $conn->error]);
        while ($row = $result->fetch_assoc()) {
            $albums[] = $row;
        }
        send_json(['albums' => $albums]);
        break;
        
    case 'get_images':
        $album_id = isset($_GET['album_id']) ? $_GET['album_id'] : null;
        $search = isset($_GET['search']) ? $conn->real_escape_string($_GET['search']) : '';
        
        // Build query with proper album filtering
        $sql = 'SELECT * FROM images WHERE 1=1';
        $params = [];
        $types = '';
        
        // Fix: Handle album_id parameter correctly
        if (isset($_GET['album_id']) && $_GET['album_id'] !== '' && $_GET['album_id'] !== 'null') {
            $sql .= ' AND album_id = ?';
            $params[] = intval($_GET['album_id']);
            $types .= 'i';
        }
        
        // Handle search parameter
        if ($search) {
            $sql .= ' AND (title LIKE ? OR filename LIKE ?)';
            $params[] = '%' . $search . '%';
            $params[] = '%' . $search . '%';
            $types .= 'ss';
        }
        
        $sql .= ' ORDER BY display_order, upload_date DESC';
        
        // Execute query
        if (!empty($params)) {
            $stmt = $conn->prepare($sql);
            $stmt->bind_param($types, ...$params);
            $stmt->execute();
            $result = $stmt->get_result();
        } else {
            $result = $conn->query($sql);
        }
        
        if (!$result) {
            send_json(['error' => 'SQL error: ' . $conn->error]);
        }
        
        $images = [];
        while ($row = $result->fetch_assoc()) {
            $images[] = $row;
        }
        
        send_json(['images' => $images]);
        break;
        
    case 'upload_image':
        if (!isset($_FILES['file'])) {
            send_json(['error' => 'No file uploaded']);
            return;
        }
        
        $file = $_FILES['file'];
        $album_id = isset($_POST['album_id']) && $_POST['album_id'] !== '' ? intval($_POST['album_id']) : null;
        $title = $conn->real_escape_string($_POST['title'] ?? pathinfo($file['name'], PATHINFO_FILENAME));
        
        $upload_dir = 'uploads/';
        if (!is_dir($upload_dir)) mkdir($upload_dir, 0777, true);
        
        $filename = uniqid() . '_' . basename($file['name']);
        $target = $upload_dir . $filename;
        
        if (move_uploaded_file($file['tmp_name'], $target)) {
            $file_size = filesize($target);
            $upload_date = date('Y-m-d H:i:s');
            $display_order = 0;
            
            $sql = "INSERT INTO images (filename, title, album_id, file_size, upload_date, display_order, thumbnail_path, full_path) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
            
            $stmt = $conn->prepare($sql);
            $stmt->bind_param('ssiisiss', 
                $filename, 
                $title, 
                $album_id, 
                $file_size, 
                $upload_date, 
                $display_order, 
                $target, 
                $target
            );
            
            if ($stmt->execute()) {
                send_json(['success' => true, 'id' => $conn->insert_id]);
            } else {
                send_json(['error' => 'Failed to save image record']);
            }
        } else {
            send_json(['error' => 'Failed to move uploaded file']);
        }
        break;
        
    case 'delete_image':
        $id = intval($_POST['id'] ?? 0);
        $stmt = $conn->prepare("SELECT full_path FROM images WHERE id = ?");
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $result = $stmt->get_result();
        
        if ($row = $result->fetch_assoc()) {
            @unlink($row['full_path']);
            $stmt = $conn->prepare("DELETE FROM images WHERE id = ?");
            $stmt->bind_param('i', $id);
            if ($stmt->execute()) {
                send_json(['success' => true]);
            } else {
                send_json(['error' => 'Failed to delete image']);
            }
        } else {
            send_json(['error' => 'Image not found']);
        }
        break;
    case 'rename_image':
        $id = intval($_POST['id'] ?? 0);
        $new_title = $conn->real_escape_string($_POST['title'] ?? '');
        if (!$new_title) {
            send_json(['error' => 'Title is required']);
        }
        $stmt = $conn->prepare("UPDATE images SET title = ? WHERE id = ?");
        $stmt->bind_param('si', $new_title, $id);
        if ($stmt->execute()) {
            send_json(['success' => true]);
        } else {
            send_json(['error' => 'Failed to rename image']);
        }
        break;
        
    case 'create_album':
        $name = $conn->real_escape_string($_POST['name'] ?? '');
        if (!$name) {
            send_json(['error' => 'Album name required']);
            return;
        }
        
        $stmt = $conn->prepare("INSERT INTO albums (name, created_date) VALUES (?, NOW())");
        $stmt->bind_param('s', $name);
        
        if ($stmt->execute()) {
            send_json(['success' => true, 'id' => $conn->insert_id]);
        } else {
            send_json(['error' => 'Failed to create album']);
        }
        break;
        
    case 'move_images':
        $album_id = isset($_POST['album_id']) && $_POST['album_id'] !== '' ? intval($_POST['album_id']) : null;
        $ids = is_array($_POST['ids']) ? $_POST['ids'] : [];
        $ids = array_map('intval', $ids);
        
        if (!empty($ids)) {
            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $sql = "UPDATE images SET album_id = ? WHERE id IN ($placeholders)";
            
            $stmt = $conn->prepare($sql);
            $params = array_merge([$album_id], $ids);
            $types = str_repeat('i', count($params));
            $stmt->bind_param($types, ...$params);
            
            if ($stmt->execute()) {
                send_json(['success' => true]);
            } else {
                send_json(['error' => 'Failed to move images']);
            }
        } else {
            send_json(['success' => true]);
        }
        break;
        
    case 'delete_album':
        $id = intval($_POST['id'] ?? 0);
        
        // First move all images to no album
        $stmt = $conn->prepare("UPDATE images SET album_id = NULL WHERE album_id = ?");
        $stmt->bind_param('i', $id);
        $stmt->execute();
        
        // Then delete the album
        $stmt = $conn->prepare("DELETE FROM albums WHERE id = ?");
        $stmt->bind_param('i', $id);
        
        if ($stmt->execute()) {
            send_json(['success' => true]);
        } else {
            send_json(['error' => 'Failed to delete album']);
        }
        break;
        
    default:
        send_json(['error' => 'Invalid action']);
}
