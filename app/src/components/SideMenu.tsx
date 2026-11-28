import React from 'react';
import Box from '@mui/joy/Box';
import Drawer from '@mui/joy/Drawer';
import IconButton from '@mui/joy/IconButton';
import CloseIcon from '@mui/icons-material/Close';
import List from '@mui/joy/List';
import Divider from '@mui/joy/Divider';
import ListItem from '@mui/joy/ListItem';
import ListItemButton from '@mui/joy/ListItemButton';
import CameraFrontIcon from '@mui/icons-material/CameraFront';
import Face6Icon from '@mui/icons-material/Face6';
import AttachMoneyRoundedIcon from '@mui/icons-material/AttachMoneyRounded';
import AddIcon from '@mui/icons-material/Add';
import HouseIcon from '@mui/icons-material/House';
import TheatersIcon from '@mui/icons-material/Theaters';
import { Link } from 'react-router-dom';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import ListItemContent from "@mui/joy/ListItemContent";
import Typography from "@mui/joy/Typography";

type SideMenuProps = {
    isOpen: boolean;
    toggleMenu: (open: boolean) => void;
    navigateTo: (path: string) => void; // Function to handle navigation
};

const SideMenu: React.FC<SideMenuProps> = ({ isOpen, toggleMenu }) => {
    return (
        <Drawer
            size="sm"
            open={isOpen}
            onClose={() => toggleMenu(false)}
            sx={{ padding: '16px' }}
        >
            <Box
                sx={{
                    width: 240,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                    padding: 2,
                }}
            >
                {/* Close Button */}
                <IconButton
                    size="sm"
                    color="neutral"
                    onClick={() => toggleMenu(false)}
                    sx={{ alignSelf: 'flex-end' }}
                >
                    <CloseIcon />
                </IconButton>

                {/* Navigation List */}
                <List>
                    <ListItem>
                        <ListItemButton component={Link} to="/" onClick={() => toggleMenu(false)}>
                            <HouseIcon sx={{ marginRight: 1 }} />
                            Dashboard
                        </ListItemButton>
                    </ListItem>
                    <Divider />
                    <ListItem>
                        <ListItemButton component={Link} to="/start" onClick={() => toggleMenu(false)}>
                            <AddIcon sx={{ marginRight: 1 }} />
                            Start Here
                        </ListItemButton>
                    </ListItem>
                    <Divider />
                    <ListItem>
                        <ListItemButton component={Link} to="/hold-product" onClick={() => toggleMenu(false)}>
                            <Inventory2Icon sx={{ marginRight: 1 }} />
                            Hold Your Product
                        </ListItemButton>
                    </ListItem>
                    <Divider />
                    <ListItem>
                        <ListItemButton component={Link} to="/videos" onClick={() => toggleMenu(false)}>
                            <TheatersIcon sx={{ marginRight: 1 }} />
                            Videos
                        </ListItemButton>
                    </ListItem>
                    <Divider />
                    <ListItem>
                        <ListItemButton component={Link} to="/ai-models" onClick={() => toggleMenu(false)}>
                            <Face6Icon sx={{ marginRight: 1 }} />
                            AI Models
                        </ListItemButton>
                    </ListItem>
                    <Divider />
                    <ListItem>
                        <ListItemButton component={Link} to="/creators-library" onClick={() => toggleMenu(false)}>
                            <CameraFrontIcon sx={{ marginRight: 1 }} />
                            Creators
                        </ListItemButton>
                    </ListItem>
                    <Divider />
                    <ListItem>
                        <ListItemButton component={Link} to="/billing" onClick={() => toggleMenu(false)}>
                            <AttachMoneyRoundedIcon sx={{ marginRight: 1 }} />
                            Billing
                        </ListItemButton>
                    </ListItem>


                </List>

            </Box>
        </Drawer>
    );
};

export default SideMenu;