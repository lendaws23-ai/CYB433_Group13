// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract ProductAuthenticity {

    enum Status { None, Manufactured, WithRetailer, Sold, Revoked }

    struct Product { // at least 1 struct stored in a mapping
        address manufacturer;
        address currentHolder;
        Status status;
        address pendingReceiver;
        uint256 pendingSince;
        bool stolen;
        string metadataCid; // for privacy purposes
    }

    mapping (bytes32 => Product) private products;

    // define roles
address public immutable admin;
    mapping (address => bool) public isManufacturer;
    mapping (address => bool) public isRetailer;

    // custom errors
    error NotAdmin();
    error NotManufacturer();
    error ZeroAddress();
    error AlreadyManufacturer();
    error AlreadyRetailer();
    error AdminCannotHaveRole();
    error ManufacturerNotFound();
    error RetailerNotFound();
    error ProductAlreadyExists();
    error EmptySerial();
    error EmptyCid();
    error ProductNotFound();
    error NotProductManufacturer();
    error AlreadyRevoked();
    error NotCurrentHolder();
    error AlreadyStolen();
    error ProductIsRevoked();
    error ProductIsStolen();
    error NoPendingTransfer();
    error ManufacturerNotApproved();
    error CannotTransferToSelf();
    error InvalidReceiver();
    error TransferAlreadyPending();
    error NotPendingReceiver();
    error TransferExpired();

    // events (numbered as in the Events table)
    event ManufacturerAdded(address indexed manufacturer);                                  // 1
    event ManufacturerRemoved(address indexed manufacturer);                                // 2
    event RetailerAdded(address indexed retailer);                                          // 3
    event RetailerRemoved(address indexed retailer);                                        // 4
    event ProductRegistered(bytes32 indexed productId, address indexed manufacturer, string cid); // 5
    event TransferInitiated(bytes32 indexed productId, address indexed from, address indexed to); // 6
    event TransferAccepted(bytes32 indexed productId, address indexed from, address indexed to, Status newStatus); // 7
    event TransferCancelled (bytes32 indexed productId, address indexed whoCanceled);       // 8
    event ProductRevoked(bytes32 indexed productId, address indexed manufacturer);          // 9
    event ProductReportedStolen(bytes32 indexed productId, address indexed reporter);       // 11

    constructor() {
        admin = msg.sender;
    }

    // custom modifiers for access control
    modifier onlyAdmin() {
        if (admin != msg.sender) revert NotAdmin();
        _;
    }

    modifier onlyManufacturer() {
        if (!isManufacturer[msg.sender]) revert NotManufacturer();
        _;
    }

    // helper function holding hand-over rules 
    function _isAllowedReceiver(Status s, address to) internal view returns (bool) {
        if (to == admin) return false;   // separation of duties: the admin never owns products
        if (s == Status.Manufactured && isRetailer[to]) {
            return true;
        } else if (s == Status.WithRetailer && !isManufacturer[to]) {
            return true;
        } else if (s == Status.Sold) {
            return true;
        }
        return false;
    }

    // Managing accounts (Admin only)

    // 1
    function addManufacturer(address addr) public onlyAdmin {
        if (addr == address(0)) revert ZeroAddress();
        if (isManufacturer[addr]) revert AlreadyManufacturer();
        if (isRetailer[addr]) revert AlreadyRetailer();
        if (addr == admin) revert AdminCannotHaveRole();

        isManufacturer[addr] = true;

        emit ManufacturerAdded(addr);
    }

    // 2
    function removeManufacturer(address addr) public onlyAdmin {
        if (!isManufacturer[addr]) revert ManufacturerNotFound();

        isManufacturer[addr] = false;

        emit ManufacturerRemoved(addr);
    }

    // 3
    function addRetailer(address addr) public onlyAdmin {
        if (addr == address(0)) revert ZeroAddress();
        if (isManufacturer[addr]) revert AlreadyManufacturer();
        if (isRetailer[addr]) revert AlreadyRetailer();
        if (addr == admin) revert AdminCannotHaveRole();

        isRetailer[addr] = true;

        emit RetailerAdded(addr);
    }

    // 4
    function removeRetailer(address addr) public onlyAdmin {
        if (!isRetailer[addr]) revert RetailerNotFound();

        isRetailer[addr] = false;

        emit RetailerRemoved(addr);
    }

    // Product lifecycle 

    // 5
    function registerProduct(string memory serialNumber, string memory metadataCid) public onlyManufacturer returns (bytes32 id) {
        id = keccak256(abi.encode(msg.sender, serialNumber));
        if (products[id].status != Status.None) revert ProductAlreadyExists();
        if (bytes(serialNumber).length == 0) revert EmptySerial();
        if (bytes(metadataCid).length == 0) revert EmptyCid();

        products[id] = Product(msg.sender, msg.sender, Status.Manufactured, address(0), 0, false, metadataCid);

        emit ProductRegistered(id, msg.sender, metadataCid);
    }

    // 6  initiateTransfer  
    function initiateTransfer (bytes32 id, address to) public {
        Product storage p = products[id];

        if (p.status == Status.None) revert ProductNotFound();
        if (p.currentHolder != msg.sender) revert NotCurrentHolder();
        if (p.status == Status.Revoked) revert ProductIsRevoked();
        if (p.stolen) revert ProductIsStolen();
        if (!isManufacturer[p.manufacturer]) revert ManufacturerNotApproved();
        if (p.pendingReceiver != address(0)) revert TransferAlreadyPending();
        if (to == address(0)) revert ZeroAddress();
        if (to == p.currentHolder) revert CannotTransferToSelf();
        if (!_isAllowedReceiver(p.status, to)) revert InvalidReceiver();

        p.pendingReceiver = to;
        p.pendingSince = block.timestamp;

        emit TransferInitiated (id, msg.sender, to);
    }

    // 7  acceptTransfer    
    function acceptTransfer (bytes32 id) public {
        Product storage p = products[id];

        if (p.status == Status.None) revert ProductNotFound();
        if (p.pendingReceiver != msg.sender) revert NotPendingReceiver();
        if (p.status == Status.Revoked) revert ProductIsRevoked();
        if (p.stolen) revert ProductIsStolen();
        if (!isManufacturer[p.manufacturer]) revert ManufacturerNotApproved();
        if (block.timestamp > p.pendingSince + 7 days) revert TransferExpired();
        if (!_isAllowedReceiver(p.status, msg.sender)) revert InvalidReceiver();

        address from = p.currentHolder;
        p.currentHolder = msg.sender;
        if (p.status != Status.Sold && isRetailer[msg.sender]){
            p.status = Status.WithRetailer;
        }
        else {
            p.status = Status.Sold;
        }
        p.pendingReceiver = address (0);
        p.pendingSince = 0;

        emit TransferAccepted(id, from, msg.sender, p.status);
    }

    // 8  cancelTransfer   
    function cancelTransfer (bytes32 id) public {
        Product storage p = products[id];

        if (p.status == Status.None) revert ProductNotFound();
        if (p.currentHolder != msg.sender) revert NotCurrentHolder();
        if (p.pendingReceiver == address(0)) revert NoPendingTransfer();

        p.pendingReceiver = address (0);
        p.pendingSince = 0;

        emit TransferCancelled(id, msg.sender);
    }

    // 9
    function revokeProduct(bytes32 id) public onlyManufacturer {
        Product storage p = products[id];
        if (p.status == Status.None) revert ProductNotFound();
        if (p.manufacturer != msg.sender) revert NotProductManufacturer();
        if (p.status == Status.Revoked) revert AlreadyRevoked();

        p.status = Status.Revoked;

        emit ProductRevoked(id, p.manufacturer);
    }

    // 10
    function verifyProduct(bytes32 id) public view returns (Product memory) {
        Product storage p = products[id];
        if (p.status == Status.None) revert ProductNotFound();

        return p;
    }

    // 11
    function reportStolen(bytes32 id) public {
        Product storage p = products[id];
        if (p.status == Status.None) revert ProductNotFound();
        if (p.currentHolder != msg.sender) revert NotCurrentHolder();
        if (p.status == Status.Revoked) revert ProductIsRevoked();
        if (p.stolen) revert AlreadyStolen();

        p.stolen = true;

        emit ProductReportedStolen(id, msg.sender);
    }

    // 12
    function getProductId(address manufacturer, string memory serialNumber) public pure returns (bytes32) {
        return keccak256(abi.encode(manufacturer, serialNumber));
    }
}
