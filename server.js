const express = require("express");
const mongoose = require("mongoose");
const http = require("http");
const socketIo = require("socket.io");
const cors = require("cors");

const User = require("./models/User");
const GroupMessage = require("./models/GroupMessage");
const PrivateMessage = require("./models/PrivateMessage");

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

app.use(cors());
app.use(express.json());
app.use(express.static("view"));

mongoose.connect("mongodb://127.0.0.1:27017/chatapp")
    .then(() => console.log("MongoDB Connected"))
    .catch(err => console.log(err));


app.post("/signup", async (req, res) => {
    try {
        const user = new User(req.body);
        await user.save();
        res.json({ success: true });
    } catch (err) {
        res.status(400).json({
            error: err.message
        });
    }
});


app.post("/login", async (req, res) => {
    const { username, password } = req.body;

    const user = await User.findOne({ username, password });

    if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
    }

    res.json({ success: true, user });
});


io.on("connection", (socket) => {

    console.log("User connected:", socket.id);

    socket.on("joinRoom", async ({ username, room }) => {

        // Leave previous room first
        if (socket.currentRoom) {
            socket.leave(socket.currentRoom);
        }

        socket.join(room);
        socket.currentRoom = room;
        socket.username = username;

        console.log(username + " joined " + room);

        // Send previous messages
        const messages = await GroupMessage.find({ room });
        socket.emit("previousMessages", messages);
    });

    socket.on("leaveRoom", () => {

        if (socket.currentRoom) {
            console.log(socket.username + " left " + socket.currentRoom);
            socket.leave(socket.currentRoom);
            socket.currentRoom = null;
        }
    });

    socket.on("groupMessage", async (data) => {

        if (!socket.currentRoom) return;

        const message = new GroupMessage(data);
        await message.save();

        io.to(data.room).emit("newMessage", data);
    });

});


server.listen(3000, () => {
    console.log("Server running on http://localhost:3000");
});
