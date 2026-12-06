const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http, { cors: { origin: "*" } });

app.use(express.static('public'));

// Create an object to store drawing history for each room
const roomHistories = {};
// Similarly create an object to store usernames for each room
const users = {}; 

io.on('connection', (socket) => {
    // Store username in socket object, and broadcast user join,leave, and track user count 
    socket.on('userJoin', (name) => {
        users[socket.id] = name || 'Anonymous';
        io.emit('countUpdate', io.engine.clientsCount); // Fixed: changed 'o.emit' to 'io.emit'
        socket.broadcast.emit('traffic', `${users[socket.id]} joined the canvas`);
    });

    socket.on('join-room', (roomId) => {
        socket.join(roomId);
        
        // If the room already has drawing history, send it to the new user immediately
        if (roomHistories[roomId]) {
            socket.emit('load-history', roomHistories[roomId]);
        } else {
            roomHistories[roomId] = []; // Initialize history array if it's a new room
        }
        
        socket.on('drawing', (data) => {
            // Save the new line data into the room's history array
            if (roomHistories[roomId]) {
                roomHistories[roomId].push(data);
            }
            socket.to(roomId).emit('drawing', data);
        });

        socket.on('mouse-move', (data) => {
            socket.to(roomId).emit('mouse-move', { id: socket.id, x: data.x, y: data.y, name: users[socket.id]});
        });

        socket.on('disconnect', () => {
            // Remove the user from the users object and notify others
            const name = users[socket.id];
            if (name) {
                delete users[socket.id];
                io.emit('countUpdate', io.engine.clientsCount);
                io.emit('traffic', `${name} left the canvas`);
            }

            io.to(roomId).emit('user-disconnected', socket.id);
        });


    socket.on('clear-canvas', () => {
            if (roomHistories[roomId]) {
            roomHistories[roomId] = []; // Clear stored history memory for this room
            }
            io.to(roomId).emit('clear-canvas'); // Tell everyone in the room to wipe their screens
        });
    });
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, () => {
    console.log(`ScribbleShare running at http://localhost:${PORT}`);
});
