import { useState, useEffect } from "react";
import "./homepage.css";

interface Card {
    id: string;
    name: string;
    images: {
        small: string;
        large: string;
    };
    types: string[];
    rarity: string;
    set: {
        total: number;
    };
    cardmarket: {
        prices: {
            trendPrice: number;
        };
    };
    quantity?: number;
}

interface Set {
    id: string;
    name: string;
}

function Homepage() {
    const [data, setData] = useState<Card[]>([]);
    const [allData, setAllData] = useState<Card[]>([]);
    const [loading, setLoading] = useState(true);
    const [cart, setCart] = useState<Card[]>(() => {
        const savedCart = localStorage.getItem('pokemonCart');
        return savedCart ? JSON.parse(savedCart) : [];
    });
    const [showCart, setShowCart] = useState(false);
    const [sets, setSets] = useState<Set[]>([]);
    const [types, setTypes] = useState<string[]>([]);
    const [rarities, setRarities] = useState<string[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedSet, setSelectedSet] = useState<string>('');
    const [selectedRarity, setSelectedRarity] = useState<string>('');
    const [selectedType, setSelectedType] = useState<string>('');
    const [addedToCart, setAddedToCart] = useState<string[]>(() => {
        const savedCart = localStorage.getItem('pokemonCart');
        if (savedCart) {
            const cart: Card[] = JSON.parse(savedCart);
            return cart.map(item => item.id);
        }
        return [];
    });
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [cardCache, setCardCache] = useState<{ [key: string]: { data: Card[], totalCount: number } }>(() => {
        const savedCache = localStorage.getItem('pokemonCardCache');
        return savedCache ? JSON.parse(savedCache) : {};
    });
    const [showSetDropdown, setShowSetDropdown] = useState(false);
    const [showTypeDropdown, setShowTypeDropdown] = useState(false);
    const [showRarityDropdown, setShowRarityDropdown] = useState(false);

    const handleSetDropdown = () => {
        setShowSetDropdown(!showSetDropdown);
        setShowTypeDropdown(false);
        setShowRarityDropdown(false);
    };

    const handleTypeDropdown = () => {
        setShowTypeDropdown(!showTypeDropdown);
        setShowSetDropdown(false);
        setShowRarityDropdown(false);
    };

    const handleRarityDropdown = () => {
        setShowRarityDropdown(!showRarityDropdown);
        setShowSetDropdown(false);
        setShowTypeDropdown(false);
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            if (!target.closest('.nav-link')) {
                setShowSetDropdown(false);
                setShowTypeDropdown(false);
                setShowRarityDropdown(false);
            }
        };

        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, []);

    const handleAddToCart = (card: Card) => {
        const updatedCart = [...cart, { ...card, quantity: 1 }];
        setCart(updatedCart);
        localStorage.setItem('pokemonCart', JSON.stringify(updatedCart));
        setAddedToCart(prev => [...prev, card.id]);

        setData(prevData =>
            prevData.map(item =>
                item.id === card.id ? { ...item, set: { ...item.set, total: item.set.total - 1 } } : item
            )
        );
    };

    const toggleCart = () => {
        const newShowCart = !showCart;
        setShowCart(newShowCart);

        if (window.innerWidth <= 768) {
            if (newShowCart) {
                document.body.classList.add('cart-open');
            } else {
                document.body.classList.remove('cart-open');
            }
        }
    };

    const clearCart = () => {
        setData(prevData =>
            prevData.map(item => {
                const cartItem = cart.find(c => c.id === item.id);
                if (cartItem) {
                    return { ...item, set: { ...item.set, total: item.set.total + (cartItem.quantity || 1) } };
                }
                return item;
            })
        );
        setCart([]);
        setAddedToCart([]);
        localStorage.removeItem('pokemonCart');
        if (window.innerWidth <= 768) {
            document.body.classList.remove('cart-open');
        }
    };


    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                let url = `/api/v2/cards/?page=${currentPage}&pageSize=20`;

                const params: string[] = [];
                if (selectedSet) params.push(`set.id:${selectedSet}`);
                if (selectedType) params.push(`types:${selectedType}`);
                if (selectedRarity) params.push(`rarity:"${selectedRarity}"`);

                if (params.length > 0) {
                    url += `&q=${params.join(' ')}`;
                }

                const cacheKey = url;

                if (cardCache[cacheKey]) {
                    console.log('โหลดข้อมูลจาก cache:', cacheKey);
                    setAllData(cardCache[cacheKey].data);
                    setData(cardCache[cacheKey].data);
                    if (cardCache[cacheKey].totalCount) {
                        setTotalPages(Math.ceil(cardCache[cacheKey].totalCount / 20));
                    }
                    setLoading(false);
                    return;
                }

                console.log('โหลดข้อมูลจาก API:', cacheKey);
                const response = await fetch(url, { cache: 'reload' });
                if (!response.ok) {
                    throw new Error('Network response was not ok');
                }

                const result = await response.json();

                const updatedCache = {
                    ...cardCache,
                    [cacheKey]: {
                        data: result.data,
                        totalCount: result.totalCount || 0
                    }
                };
                setCardCache(updatedCache);
                localStorage.setItem('pokemonCardCache', JSON.stringify(updatedCache));

                setAllData(result.data);
                setData(result.data);
                if (result.totalCount) {
                    setTotalPages(Math.ceil(result.totalCount / 20));
                }
            } catch (error) {
                console.error('Error fetching data:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [selectedSet, selectedType, selectedRarity, currentPage]);

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedSet, selectedType, selectedRarity]);

    useEffect(() => {
        if (searchTerm.trim() === '') {
            setData(allData);
        } else {
            const filtered = allData.filter(card =>
                card.name.toLowerCase().includes(searchTerm.toLowerCase())
            );
            setData(filtered);
        }
    }, [searchTerm, allData]);

    useEffect(() => {
        fetch('/api/v2/sets', {
            cache: 'force-cache'
        })
            .then(response => response.json())
            .then(result => setSets(result.data))
            .catch(error => {
                console.error('Error fetching sets:', error);
            });
    }, []);

    useEffect(() => {
        fetch('/api/v2/types', {
            cache: 'force-cache'
        })
            .then(response => response.json())
            .then(result => setTypes(result.data))
            .catch(error => {
                console.error('Error fetching types:', error);
            });
    }, []);

    useEffect(() => {
        fetch('/api/v2/rarities', {
            cache: 'force-cache'
        })
            .then(response => response.json())
            .then(result => setRarities(result.data))
            .catch(error => {
                console.error('Error fetching rarities:', error);
            });
    }, []);


    const handleUpdateCart = (card: Card, action: "add" | "remove" | "inputNumber", quantity?: number) => {
        let updatedCart: Card[] = [];

        if (action === "add") {
            updatedCart = cart.map(item =>
                item.id === card.id ? { ...item, quantity: (item.quantity || 1) + 1 } : item
            );
            setCart(updatedCart);
            localStorage.setItem('pokemonCart', JSON.stringify(updatedCart));
            setData(prevData =>
                prevData.map(item =>
                    item.id === card.id ? { ...item, set: { ...item.set, total: item.set.total - 1 } } : item
                )
            );
        } else if (action === "remove") {
            updatedCart = cart.map(item => {
                if (item.id === card.id) {
                    const newQuantity = (item.quantity || 1) - 1;
                    return newQuantity > 0 ? { ...item, quantity: newQuantity } : null;
                }
                return item;
            }).filter(item => item !== null) as Card[];

            const itemStillInCart = updatedCart.some(item => item.id === card.id);
            setCart(updatedCart);
            localStorage.setItem('pokemonCart', JSON.stringify(updatedCart));

            setData(prevData =>
                prevData.map(item =>
                    item.id === card.id ? { ...item, set: { ...item.set, total: item.set.total + 1 } } : item
                )
            );

            if (!itemStillInCart) {
                setAddedToCart(prev => prev.filter(id => id !== card.id));
            }
        } else {
            if (quantity && !isNaN(quantity) && quantity > 0) {
                updatedCart = cart.map(item =>
                    item.id === card.id ? { ...item, quantity: quantity } : item
                );
                setCart(updatedCart);
                localStorage.setItem('pokemonCart', JSON.stringify(updatedCart));
            }
        }
    };


    const handleNextPage = () => {
        setCurrentPage(prev => prev + 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handlePrevPage = () => {
        if (currentPage > 1) {
            setCurrentPage(prev => prev - 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };


    return (
        <>
            {loading && (
                <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0, 0, 0, 0.5)", zIndex: 9999, display: "flex", justifyContent: "center", alignItems: "center" }}>
                    <div className="loader"></div>
                </div>
            )}

            <div className="header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "20px 100px" }}>
                <h1 style={{ fontSize: "3em", color: "#ffffff", margin: "0", fontFamily: "Poppins, sans-serif" }}>Pokemon Market</h1>
                <div style={{ display: "flex", gap: "20px", alignItems: "center" }}>
                    <div className="search-box" style={{ position: "relative", display: "inline-block" }}>
                        <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} type="search" id="search-input" className="search" placeholder="Search by Name" style={{ fontFamily: "Poppins, sans-serif", margin: "0 0 0 10px", color: "#ffffff", border: "1px solid #44475a", paddingLeft: "40px", paddingRight: "12px", height: "50px", borderRadius: "8px", backgroundColor: "#252836" }} />
                        <svg xmlns="http://www.w3.org/2000/svg" height="20px" viewBox="0 -960 960 960" width="20px" fill="#abbbc2" style={{ position: "absolute", left: "20px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}>
                            <path d="M784-120 532-372q-30 24-69 38t-83 14q-109 0-184.5-75.5T120-580q0-109 75.5-184.5T380-840q109 0 184.5 75.5T640-580q0 44-14 83t-38 69l252 252-56 56ZM380-400q75 0 127.5-52.5T560-580q0-75-52.5-127.5T380-760q-75 0-127.5 52.5T200-580q0 75 52.5 127.5T380-400Z" />
                        </svg>
                    </div>
                    <button id="cart-btn" onClick={toggleCart} className="cart" style={{ margin: "0", border: "2px solid #ea7c69" }}>
                        <svg xmlns="http://www.w3.org/2000/svg" fill="#ffffff" height="24px" viewBox="0 -960 960 960" width="24px" ><path d="M200-80q-33 0-56.5-23.5T120-160v-480q0-33 23.5-56.5T200-720h80q0-83 58.5-141.5T480-920q83 0 141.5 58.5T680-720h80q33 0 56.5 23.5T840-640v480q0 33-23.5 56.5T760-80H200Zm0-80h560v-480H200v480Zm280-240q83 0 141.5-58.5T680-600h-80q0 50-35 85t-85 35q-50 0-85-35t-35-85h-80q0 83 58.5 141.5T480-400ZM360-720h240q0-50-35-85t-85-35q-50 0-85 35t-35 85ZM200-160v-480 480Z" /></svg>
                    </button>
                </div>
            </div>
            <hr style={{ border: "none", height: "1px", backgroundColor: "#44475a", margin: "20px 100px" }} />


            {/* Card Filters */}
            <div className="card-filters" style={{ fontFamily: "Poppins, sans-serif", display: "flex", justifyContent: "space-between", alignItems: "center", margin: "0 -20xp 0 0 " }}>
                <p style={{ fontSize: "1.5em", color: "#ffffff", marginLeft: "100px" }}>Choose Card</p>
                <div className="selected-card" style={{ display: "flex", gap: "15px", margin: "0 130px 0 0 ", height: "30px", backgroundColor: "#252836", borderRadius: "10px", fontSize: "16px", color: "#ffffff" }}>

                    {/* Set Dropdown */}
                    <div className="nav-link" style={{ position: "relative", flex: "0 0 auto", height: "3vh" }}>
                        <a onClick={handleSetDropdown} style={{ cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", color: "#ffffff", textDecoration: "none", backgroundColor: "transparent", border: "1px solid #44475a", borderRadius: "10px", height: "100%", minWidth: "100px", whiteSpace: "nowrap" }}>
                            <span style={{ marginRight: "10px" }}>{selectedSet ? sets.find(s => s.id === selectedSet)?.name : "Set"}</span>
                            <span>▼</span>
                        </a>
                        {showSetDropdown && (
                            <ul className="drop-down" style={{ position: "absolute", top: "100%", left: "0", backgroundColor: "#1f1d2b", listStyle: "none", padding: "10px 0", margin: "5px 0 0 0", borderRadius: "8px", width: "100%", maxHeight: "300px", overflowY: "auto", zIndex: 1000, boxShadow: "0 4px 6px rgba(0,0,0,0.3)", scrollbarWidth: "none" }}>
                                <li onClick={() => { setSelectedSet(''); setShowSetDropdown(false); }} style={{ padding: "10px 20px", cursor: "pointer", color: "#ffffff", fontSize: "14px", whiteSpace: "nowrap" }}>Set</li>
                                {sets.map(set => (
                                    <li key={set.id} onClick={() => { setSelectedSet(set.id); setShowSetDropdown(false); }} style={{ padding: "10px 20px", cursor: "pointer", color: "#ffffff", fontSize: "14px", borderTop: "1px solid #44475a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                        {set.name}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {/* Type Dropdown */}
                    <div className="nav-link" style={{ position: "relative", flex: "0 0 auto", height: "3vh" }}>
                        <a onClick={handleTypeDropdown} style={{ cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", color: "#ffffff", textDecoration: "none", backgroundColor: "transparent", border: "1px solid #44475a", borderRadius: "10px", height: "100%", minWidth: "100px", whiteSpace: "nowrap" }}>
                            <span style={{ marginRight: "10px" }}>{selectedType || "Type"}</span>
                            <span>▼</span>
                        </a>
                        {showTypeDropdown && (
                            <ul className="drop-down" style={{ position: "absolute", top: "100%", left: "0", backgroundColor: "#1f1d2b", listStyle: "none", padding: "10px 0", margin: "5px 0 30px 0", borderRadius: "8px", width: "100%", maxHeight: "300px", overflowY: "auto", zIndex: 1000, boxShadow: "0 4px 6px rgba(0,0,0,0.3)", scrollbarWidth: "none" }}>
                                <li onClick={() => { setSelectedType(''); setShowTypeDropdown(false); }} style={{ padding: "10px 20px", cursor: "pointer", color: "#ffffff", fontSize: "14px" }}>Type</li>
                                {types.map(type => (
                                    <li key={type} onClick={() => { setSelectedType(type); setShowTypeDropdown(false); }} style={{ padding: "10px 20px", cursor: "pointer", color: "#ffffff", fontSize: "14px", borderTop: "1px solid #44475a" }}>
                                        {type}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {/* Rarity Dropdown */}
                    <div className="nav-link" style={{ position: "relative", flex: "0 0 auto", height: "3vh", marginRight: "-30px" }}>
                        <a onClick={handleRarityDropdown} style={{ cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", color: "#ffffff", textDecoration: "none", backgroundColor: "transparent", border: "1px solid #44475a", borderRadius: "10px", height: "100%", minWidth: "100px", whiteSpace: "nowrap" }}>
                            <span style={{ marginRight: "10px" }}>{selectedRarity || "Rarity"}</span>
                            <span>▼</span>
                        </a>
                        {showRarityDropdown && (
                            <ul className="drop-down" style={{ position: "absolute", top: "100%", left: "0", backgroundColor: "#1f1d2b", listStyle: "none", padding: "10px 0", margin: "5px 0 0 0", borderRadius: "8px", width: "100%", maxHeight: "300px", overflowY: "auto", zIndex: 1000, boxShadow: "0 4px 6px rgba(0,0,0,0.3)", scrollbarWidth: "none" }}>
                                <li onClick={() => { setSelectedRarity(''); setShowRarityDropdown(false); }} style={{ padding: "10px 20px", cursor: "pointer", color: "#ffffff", fontSize: "14px" }}>Rarity</li>
                                {rarities.map(rarity => (
                                    <li key={rarity} onClick={() => { setSelectedRarity(rarity); setShowRarityDropdown(false); }} style={{ padding: "10px 20px", cursor: "pointer", color: "#ffffff", fontSize: "14px", borderTop: "1px solid #44475a" }}>
                                        {rarity}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </div>

            {/* Card List */}
            <div className="card-list" style={{ display: "flex", flexWrap: "wrap", margin: "0 100px", marginTop: "30px", width: "auto", gap: "20px", padding: "20px 0", overflowX: "auto", minHeight: "calc(100vh - 300px)", fontFamily: "Poppins, sans-serif" }}>
                {data.length === 0 ? (
                    <div style={{ width: "100%", display: "flex", justifyContent: "center", alignItems: "center", minHeight: "calc(100vh - 300px)" }}>
                        <p style={{ color: "#abbbc2", fontSize: "1.2em" }}>ไม่พบข้อมูลการ์ด</p>
                    </div>
                ) : (
                    data.map((card) => (
                        <div className="card-item" key={card.id} style={{ flex: "0 0 auto", justifyContent: "space-around" }}>
                            <img className="card-img" src={card.images.small} alt={card.name} style={{ left: '50%', transform: 'translateX(-50%)' }} />
                            <div className="card-info" style={{ width: "225px", height: "150px", marginBottom: "20px" }}>
                                <h3 style={{ fontSize: "20px", marginTop: "0px" }}>{card.name}</h3>
                                <div className="text-row" style={{ marginTop: "30px", fontSize: "16px" }}>
                                    <p>{card.cardmarket.prices.trendPrice ? `$${card.cardmarket.prices.trendPrice.toFixed(2)}` : 'ไม่มีข้อมูล'}</p>
                                    <p>{card.set.total} Cards</p>
                                </div>
                                <button onClick={() => handleAddToCart(card)} disabled={addedToCart.includes(card.id)} style={{ opacity: addedToCart.includes(card.id) ? 0.5 : 1, cursor: addedToCart.includes(card.id) ? 'pointer' : 'pointer', border: "2px solid #252836", width: "225px", height: "50px" }}>
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="#ffffff" height="20px" viewBox="0 -960 960 960" width="20px" >
                                        <path d="M200-80q-33 0-56.5-23.5T120-160v-480q0-33 23.5-56.5T200-720h80q0-83 58.5-141.5T480-920q83 0 141.5 58.5T680-720h80q33 0 56.5 23.5T840-640v480q0 33-23.5 56.5T760-80H200Zm0-80h560v-480H200v480Zm280-240q83 0 141.5-58.5T680-600h-80q0 50-35 85t-85 35q-50 0-85-35t-35-85h-80q0 83 58.5 141.5T480-400ZM360-720h240q0-50-35-85t-85-35q-50 0-85 35t-35 85ZM200-160v-480 480Z" />
                                    </svg>
                                    {addedToCart.includes(card.id) ? 'Add to cart' : 'Add to cart'}
                                </button>
                            </div>
                        </div>
                    ))
                )}
                <div id="pagination" style={{ display: "flex", justifyContent: "center", textAlign: "center", alignItems: "center", gap: "20px", width: "100%", marginTop: "30px", marginBottom: "20px" }}>
                    <button onClick={handlePrevPage} disabled={currentPage === 1} id="prev-btn" className={`page-btn ${currentPage === 1 ? 'disabled' : ''}`} style={{ padding: "10px 20px", color: "#ffffff", border: "none", borderRadius: "8px", cursor: currentPage === 1 ? "not-allowed" : "pointer", fontSize: "16px" }}>Previous</button>
                    <span id="page-number" style={{ color: "#ffffff", fontSize: "16px" }}>Page {currentPage}</span>
                    <button onClick={handleNextPage} id="next-btn" className="page-btn" style={{ padding: "10px 20px", color: "#ffffff", border: "none", borderRadius: "8px", cursor: "pointer", fontSize: "16px" }}>Next</button>
                </div>
            </div>



            {/* Cart Modal */}
            <div className={`cart-modal ${showCart ? "show" : ""}`} style={{ fontFamily: "Poppins, sans-serif", backgroundColor: "#252836", display: "flex", flexDirection: "column", padding: "0" }}>
                <div style={{ position: "sticky", top: "0", backgroundColor: "#252836", width: "100%", zIndex: 1000, paddingTop: "20px", paddingBottom: "10px", paddingLeft: "20px", paddingRight: "20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "5px" }}>
                        <div className="head-modal">
                            <h3 style={{ margin: "0", color: "#ffffff", fontSize: "2em", marginBottom: "5px" }}>Cart</h3>
                            <a onClick={clearCart} style={{ color: "#abbbc2", fontSize: "16px", cursor: "pointer", textDecoration: "underline" }}>Clear all</a>
                        </div>
                        <button className="close-btn" onClick={toggleCart} style={{ background: "#ea7c69", border: "none", fontSize: "20px", color: "#ffffff", cursor: "pointer", width: "70px", height: "50px", borderRadius: "8px", alignItems: "center", display: "flex", justifyContent: "center", margin: "-10px 40px 0 0" }}>✕</button>
                    </div>
                    <div className="cart-grid-header" style={{ paddingBottom: "5px", marginBottom: "5px", display: "flex" }}>
                        <p className="cart-grid-header-item" style={{ color: "#ffffff", fontSize: "1.1em", flex: "0 0 auto" }}>Item</p>
                        <p className="cart-grid-header-qty" style={{ color: "#ffffff", fontSize: "1.1em", flex: "1", gap: "10px", paddingLeft: "60px" }}>Qty</p>
                        <p className="cart-grid-header-price" style={{ color: "#ffffff", fontSize: "1.1em", flex: "0 0 auto", marginRight: "50px" }}>Price</p>
                    </div>
                    <hr className="border-bottom-modal" style={{ margin: "0 4vh 0 0 ", border: "1px solid #2d3142ff" }} />
                </div>
                <div className="cart-content" style={{ backgroundColor: "#252836", flex: "1", overflowY: "auto", padding: "20px", paddingTop: "20px", scrollbarWidth: "none" }}>
                    {cart.length === 0 ? (
                        <p style={{ color: "#abbbc2", textAlign: "center" }}>ตะกร้าว่างเปล่า</p>
                    ) : (
                        <div className="cart-grid" style={{ display: "block", backgroundColor: "#252836", marginTop: "0px" }}>
                            {cart.map((item, index) => (
                                <div key={index} style={{ marginBottom: "20px" }}>
                                    <div className="cart-grid-item" style={{ padding: "10px 0", display: "flex", alignItems: "flex-start", gap: "15px", marginBottom: "10px" }}>
                                        <img src={item.images.small} alt={item.name} style={{ width: "80px", borderRadius: "8px", flexShrink: 0 }} />
                                        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "4px" }}>
                                            <p style={{ fontSize: "14px", margin: "0", color: "#ffffff", textAlign: "left" }}>
                                                {item.name}
                                            </p>
                                            <p style={{ color: "#abbbc2", fontSize: "14px", margin: "0", textAlign: "left" }}>
                                                ${item.cardmarket.prices.trendPrice.toFixed(2)}
                                            </p>
                                        </div>
                                        <p style={{ fontSize: "14px", color: "#ffffff", margin: "0 10px 0 0", fontWeight: "bold", marginLeft: "auto" }}>
                                            $ {(item.cardmarket.prices.trendPrice * (item.quantity || 1)).toFixed(2)}
                                        </p>
                                    </div>
                                    <div className="cart-grid-btn" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                        <button onClick={() => handleUpdateCart(item, "remove")} style={{ width: "40px", height: "40px", background: "#abbbc2", color: "#ffffff", borderRadius: "10px", cursor: "pointer", fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center", border: "none" }}>-</button>
                                        <input type="number" className="input-amount-card" value={item.quantity || 1} readOnly style={{ flex: 1, height: "40px", textAlign: "center", background: "#abbbc2", borderRadius: "10px", color: "#ffffff", border: "1px solid #2e2e2ee0", cursor: "default" }} />
                                        <button className="btn-add"
                                            onClick={() => handleUpdateCart(item, "add")}
                                            disabled={data.find(card => card.id === item.id)?.set.total === 0}
                                            style={{ width: "40px", height: "40px", background: "#abbbc2", color: "#ffffff", borderRadius: "10px", cursor: data.find(card => card.id === item.id)?.set.total === 0 ? "not-allowed" : "pointer", fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center", border: "none", opacity: data.find(card => card.id === item.id)?.set.total === 0 ? 0.5 : 1 }}>+</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <div className="cart-footer" style={{ bottom: "0", width: "100%", backgroundColor: "#252836", padding: "20px", marginTop: "auto" }}>
                    <span style={{ color: "#abbbc2", display: "flex", justifyContent: "space-between", margin: "0 50px 20px 5px", fontSize: "16px" }}>
                        <span>Total card amount</span>
                        <span>{cart.reduce((total, item) => total + (item.quantity || 1), 0)}</span>
                    </span>
                    <span style={{ color: "#abbbc2", display: "flex", justifyContent: "space-between", fontSize: "16px", margin: "0 50px 20px 5px" }}>
                        <span>Total price</span>
                        <span>$ {cart.reduce((total, item) => total + (item.cardmarket.prices.trendPrice * (item.quantity || 1)), 0).toFixed(2)}</span>
                    </span>
                    <button style={{ display: "flex", justifyContent: "center", alignItems: "center", width: "90%", height: "50px", backgroundColor: "#ea7c69", color: "#ffffff", border: "1px solid #ea7c69", borderRadius: "8px", fontSize: "16px", fontWeight: "bold", cursor: "pointer" }}>Continue to Payment</button>
                </div>
            </div>
        </>
    );
}

export default Homepage;
