import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, getDocs, doc, getDoc, addDoc, updateDoc, deleteDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = id => document.getElementById(id);
const gamesRef = collection(db, "games");
let currentUser = null;
let allGames = [];

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = "index.html"; 
        return;
    }
    currentUser = user;
    $("logoutBtn").classList.remove("hidden");
    $("userEmailDisplay").textContent = user.email;

    try {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        if (userDoc.exists() && userDoc.data().role === "admin") {
            $("adminContent").classList.remove("hidden");
            loadData();
        } else {
            $("accessDenied").classList.remove("hidden");
        }
    } catch (e) {
        $("accessDenied").classList.remove("hidden");
    }
});

$("logoutBtn").onclick = () => signOut(auth).then(() => window.location.href = "index.html");

async function loadData() {
    const snapshot = await getDocs(gamesRef);
    allGames = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));

    let totalRating = 0;
    allGames.forEach(g => totalRating += Number(g.rating) || 0);
    
    $("statTotal").textContent = allGames.length;
    $("statAvg").textContent = allGames.length ? (totalRating / allGames.length).toFixed(1) : "0.0";

    const tbody = $("gamesTable");
    if(allGames.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align: center;">Игр пока нет</td></tr>`;
        return;
    }

    tbody.innerHTML = allGames.map(g => `
        <tr>
            <td><strong>${g.title}</strong></td>
            <td>${g.genre || "—"}</td>
            <td>⭐ ${g.rating || 0}</td>
            <td>
                <button class="btn btn-ghost" style="padding: 5px 10px;" onclick="editGame('${g.id}')">✏️</button>
                <button class="btn danger" style="padding: 5px 10px;" onclick="deleteGame('${g.id}')">🗑️</button>
            </td>
        </tr>
    `).join("");
}

$("gameForm").onsubmit = async (e) => {
    e.preventDefault();
    const id = $("gameId").value;
    
    // Защита от пустого рейтинга
    let ratingValue = Number($("gameRating").value);
    if (isNaN(ratingValue)) ratingValue = 0;

    // Обработка тегов (разбиваем строку по запятым)
    const tagsString = $("gameTags").value;
    const tagsArray = tagsString.split(",").map(t => t.trim()).filter(Boolean);

    const data = {
        title: $("gameTitle").value.trim(),
        genre: $("gameGenre").value.trim(),
        tags: tagsArray,
        rating: ratingValue,
        coverUrl: $("gameCoverUrl").value.trim(),
        description: $("gameDesc").value.trim(),
        updatedAt: serverTimestamp()
    };

    try {
        if (id) {
            await updateDoc(doc(db, "games", id), data);
            alert("Игра обновлена!");
        } else {
            data.createdAt = serverTimestamp();
            data.ownerId = currentUser.uid;
            await addDoc(gamesRef, data);
            alert("Игра добавлена!");
        }
        resetForm();
        loadData();
    } catch (error) {
        alert("Ошибка: " + error.message);
    }
};

window.editGame = (id) => {
    const game = allGames.find(g => g.id === id);
    if (!game) return;
    $("gameId").value = game.id;
    $("gameTitle").value = game.title;
    $("gameGenre").value = game.genre;
    $("gameTags").value = (game.tags || []).join(", "); // Превращаем массив обратно в строку
    $("gameRating").value = game.rating || 0;
    $("gameCoverUrl").value = game.coverUrl || "";
    $("gameDesc").value = game.description || "";
    
    $("formTitle").textContent = "✏️ Редактировать игру";
    $("cancelEditBtn").classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.deleteGame = async (id) => {
    if (confirm("Вы уверены, что хотите удалить эту игру?")) {
        await deleteDoc(doc(db, "games", id));
        loadData();
    }
};

$("cancelEditBtn").onclick = resetForm;
function resetForm() {
    $("gameForm").reset();
    $("gameId").value = "";
    $("formTitle").textContent = "➕ Добавить игру";
    $("cancelEditBtn").classList.add("hidden");
}