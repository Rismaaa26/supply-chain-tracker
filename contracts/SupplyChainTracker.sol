// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SupplyChainTracker
/// @notice Mencatat perjalanan batch barang (mis. hasil tani UMKM) dari produsen hingga konsumen.
contract SupplyChainTracker {
    enum Role { None, Producer, Distributor, Retailer, Consumer }
    enum Status { Harvested, InTransit, Received }

    struct Shipment {
        uint256 id;
        string name;
        string origin;
        address currentHolder;
        address pendingHolder;
        Status status;
        uint64 createdAt;
    }

    address public immutable admin;
    uint256 public batchCount;
    mapping(address => Role) public roles;
    mapping(uint256 => Shipment) private shipments;

    event RoleAssigned(address indexed user, Role role);
    event BatchCreated(uint256 indexed batchId, address indexed producer, string name, string origin, uint256 timestamp);
    event CustodyTransferred(uint256 indexed batchId, address indexed from, address indexed to, uint256 timestamp);
    event ReceiptConfirmed(uint256 indexed batchId, address indexed receiver, uint256 timestamp);

    modifier onlyAdmin() {
        require(msg.sender == admin, "Bukan admin");
        _;
    }

    modifier batchExists(uint256 id) {
        require(id > 0 && id <= batchCount, "Batch tidak ada");
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    /// @notice Admin menetapkan peran sebuah alamat.
    function assignRole(address user, Role role) external onlyAdmin {
        require(user != address(0), "Alamat nol");
        require(role != Role.None, "Role tidak valid");
        roles[user] = role;
        emit RoleAssigned(user, role);
    }

    /// @notice Produsen membuat batch baru (tahap panen).
    function createBatch(string calldata name, string calldata origin) external returns (uint256 id) {
        require(roles[msg.sender] == Role.Producer, "Hanya produsen");
        require(bytes(name).length > 0, "Nama kosong");
        id = ++batchCount;
        shipments[id] = Shipment(id, name, origin, msg.sender, address(0), Status.Harvested, uint64(block.timestamp));
        emit BatchCreated(id, msg.sender, name, origin, block.timestamp);
    }

    /// @notice Pemegang saat ini menunjuk penerima berikutnya (status menjadi InTransit).
    function transferCustody(uint256 id, address to) external batchExists(id) {
        Shipment storage s = shipments[id];
        require(msg.sender == s.currentHolder, "Bukan pemegang saat ini");
        require(s.status != Status.InTransit, "Masih dalam pengiriman");
        require(to != address(0) && to != msg.sender, "Penerima tidak valid");
        // Penerima harus tepat satu tahap setelah pengirim
        require(uint8(roles[to]) == uint8(roles[msg.sender]) + 1, "Urutan peran salah");
        s.pendingHolder = to;
        s.status = Status.InTransit;
        emit CustodyTransferred(id, msg.sender, to, block.timestamp);
    }

    /// @notice Penerima yang ditunjuk mengonfirmasi; kepemilikan berpindah.
    function confirmReceipt(uint256 id) external batchExists(id) {
        Shipment storage s = shipments[id];
        require(s.status == Status.InTransit, "Tidak sedang dikirim");
        require(msg.sender == s.pendingHolder, "Bukan penerima yang ditunjuk");
        s.currentHolder = msg.sender;
        s.pendingHolder = address(0);
        s.status = Status.Received;
        emit ReceiptConfirmed(id, msg.sender, block.timestamp);
    }

    function getShipment(uint256 id) external view batchExists(id) returns (Shipment memory) {
        return shipments[id];
    }
}
