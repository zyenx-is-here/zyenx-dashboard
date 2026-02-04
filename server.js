const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'tasks.json');

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// Ensure tasks.json exists
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]));
}

// API Routes
app.get('/api/tasks', (req, res) => {
    fs.readFile(DATA_FILE, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ error: 'Failed to read data' });
        try {
            res.json(JSON.parse(data));
        } catch (e) {
            res.json([]);
        }
    });
});

app.post('/api/tasks', (req, res) => {
    const newTask = req.body;
    fs.readFile(DATA_FILE, 'utf8', (err, data) => {
        const tasks = err ? [] : JSON.parse(data || '[]');
        tasks.push(newTask);
        fs.writeFile(DATA_FILE, JSON.stringify(tasks, null, 2), (err) => {
            if (err) return res.status(500).json({ error: 'Failed to save' });
            res.json(newTask);
        });
    });
});

app.put('/api/tasks/:id', (req, res) => {
    const { id } = req.params;
    const updates = req.body;
    
    fs.readFile(DATA_FILE, 'utf8', (err, data) => {
        let tasks = JSON.parse(data || '[]');
        const index = tasks.findIndex(t => t.id === id);
        
        if (index !== -1) {
            tasks[index] = { ...tasks[index], ...updates };
            fs.writeFile(DATA_FILE, JSON.stringify(tasks, null, 2), () => {
                res.json(tasks[index]);
            });
        } else {
            res.status(404).json({ error: 'Task not found' });
        }
    });
});

app.delete('/api/tasks/:id', (req, res) => {
    const { id } = req.params;
    fs.readFile(DATA_FILE, 'utf8', (err, data) => {
        let tasks = JSON.parse(data || '[]');
        tasks = tasks.filter(t => t.id !== id);
        fs.writeFile(DATA_FILE, JSON.stringify(tasks, null, 2), () => {
            res.json({ success: true });
        });
    });
});

// Start
app.listen(PORT, () => {
    console.log(`⚡ ZyenxBoard running on port ${PORT}`);
});
