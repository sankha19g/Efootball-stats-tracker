(function () {
    'use strict';

    var tr = window.pesdbTranslate || function (key, replacements, fallback) { return fallback || key; };

    var dataElement = document.getElementById('player-progression-data');
    if (!dataElement) return;

    var player;
    try {
        player = JSON.parse(dataElement.textContent);
    } catch (error) {
        return;
    }

    var categoryDefinitions = player.categories || {};
    var positionWeights = {
        height: [186, 136, 49, 49, 61, 37, 12, 12, 37, 49, 49, 62, 99],
        offensive_awareness: [0, 14, 61, 61, 61, 98, 98, 98, 171, 159, 159, 173, 210],
        ball_control: [13, 27, 86, 86, 122, 171, 171, 171, 196, 159, 159, 210, 123],
        dribbling: [0, 14, 61, 61, 37, 98, 122, 110, 122, 159, 159, 123, 62],
        tight_possession: [0, 0, 37, 37, 24, 49, 61, 73, 73, 86, 86, 86, 37],
        low_pass: [27, 41, 61, 61, 122, 208, 135, 135, 196, 73, 73, 99, 37],
        lofted_pass: [40, 68, 147, 147, 122, 159, 196, 196, 159, 98, 98, 74, 12],
        finishing: [0, 27, 24, 24, 37, 73, 86, 86, 184, 159, 159, 284, 358],
        heading: [0, 55, 24, 24, 61, 24, 12, 12, 24, 24, 24, 25, 62],
        set_piece_taking: [0, 14, 24, 24, 12, 12, 24, 24, 12, 12, 12, 12, 12],
        curl: [0, 14, 24, 24, 12, 12, 24, 24, 12, 12, 12, 12, 12],
        speed: [13, 136, 220, 220, 61, 61, 196, 196, 98, 220, 220, 86, 99],
        acceleration: [40, 150, 184, 184, 61, 86, 159, 159, 86, 159, 159, 99, 123],
        kicking_power: [53, 27, 24, 24, 49, 73, 24, 24, 73, 61, 61, 99, 123],
        jumping: [133, 109, 37, 37, 37, 12, 12, 12, 12, 24, 24, 37, 62],
        physical_contact: [80, 204, 98, 98, 122, 49, 24, 24, 24, 37, 37, 37, 86],
        balance: [0, 0, 24, 24, 12, 24, 61, 61, 24, 73, 73, 74, 86],
        stamina: [0, 68, 196, 196, 196, 196, 147, 147, 86, 49, 49, 49, 37],
        defensive_awareness: [13, 286, 147, 147, 220, 86, 49, 49, 24, 12, 12, 0, 0],
        tackling: [0, 191, 86, 86, 122, 86, 24, 24, 24, 12, 12, 12, 12],
        aggression: [0, 82, 37, 37, 98, 37, 12, 12, 12, 12, 12, 12, 12],
        defensive_engagement: [0, 14, 24, 24, 24, 24, 24, 24, 24, 24, 24, 12, 12],
        gk_awareness: [279, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        gk_catching: [226, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        gk_parrying: [173, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        gk_reflexes: [173, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        gk_reach: [226, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    };

    var allCategoryKeys = Object.keys(categoryDefinitions);
    var selectedPosition = player.position;
    var allocations = {};
    allCategoryKeys.forEach(function (key) { allocations[key] = 0; });
    var activeBoosters = {};
    (player.boosters || []).forEach(function (booster) {
        activeBoosters[String(booster.slot)] = booster.active === true;
    });
    var managerConfig = player.manager && player.manager.enabled === true ? player.manager : null;
    var selectedManager = null;
    var managerActive = false;
    var managerCatalog = null;
    var managerCatalogPromise = null;

    var categoryContainer = document.querySelector('[data-progression-categories]');
    var positionInput = document.querySelector('[data-progression-position]');
    var maxLevelInput = document.querySelector('[data-max-level]');
    var positionResetButton = document.querySelector('[data-reset-position]');
    var maxLevelResetButton = document.querySelector('[data-reset-max-level]');
    var usedOutput = document.querySelector('[data-points-used]');
    var remainingOutput = document.querySelector('[data-points-remaining]');
    var overallOutputs = document.querySelectorAll('[data-progression-overall], [data-card-overall]');
    var heroOverallOutput = document.querySelector('[data-current-overall]');
    var heroMaxOutput = document.querySelector('[data-current-max]');
    var cardPositionOutput = document.querySelector('[data-card-position]');
    var heroPositionOutput = document.querySelector('[data-current-position]');
    var cardImage = document.querySelector('[data-player-card-image]');
    var cardOverlay = document.querySelector('[data-progression-card-overlay]');
    var warning = document.querySelector('[data-progression-warning]');
    var maxButton = document.querySelector('[data-progression-max]');
    var resetButton = document.querySelector('[data-progression-reset]');
    var addCompareButton = document.querySelector('[data-add-compare-build]');
    var heroCompareButton = document.querySelector('[data-hero-add-compare]');
    var heroCompareFeedback = document.querySelector('[data-hero-compare-feedback]');
    var compareEditingNotice = document.querySelector('[data-compare-editing]');
    var cancelCompareEditButton = document.querySelector('[data-cancel-compare-edit]');
    var compareFeedback = document.querySelector('[data-compare-feedback]');
    var managerSelector = document.querySelector('[data-manager-selector]');
    var managerToggle = document.querySelector('[data-manager-toggle]');
    var managerDialogTrigger = document.querySelector('[data-manager-dialog-open]');
    var managerDialog = document.querySelector('[data-manager-dialog]');
    var managerSearch = document.querySelector('[data-manager-search]');
    var managerOptions = document.querySelector('[data-manager-options]');
    var managerStatus = document.querySelector('[data-manager-status]');
    var managerSelectedName = document.querySelector('[data-manager-selected-name]');
    var managerSelectedProficiency = document.querySelector('[data-manager-selected-proficiency]');
    var managerSelectedSummary = document.querySelector('[data-manager-selected-summary]');
    var editingCompareKey = '';
    var statusMessage = '';
    var currentOverall = player.baseOverall;
    var currentMaxOverall = player.databaseMaxOverall;
    var currentStats = Object.assign({}, player.baseStats);
    var activePanel = 'overview';

    function compareStats(stats) {
        var fixedStats = player.compare && player.compare.staticStats ? player.compare.staticStats : {};
        return Object.assign({}, fixedStats, stats || {});
    }

    if (player.progressionEnabled === false) {
        var staticCompareBuild = function () {
            var metadata = player.compare ? JSON.parse(JSON.stringify(player.compare)) : {};
            metadata.position = player.position;
            metadata.positionLabel = positionLabel(player.position);
            metadata.maxLevel = Math.max(1, Math.floor(Number(player.maxLevel) || 1));
            metadata.usedPoints = 0;
            metadata.availablePoints = 0;
            metadata.overall = player.baseOverall;
            metadata.maxOverall = player.databaseMaxOverall;
            metadata.stats = compareStats(player.baseStats);
            metadata.baseStats = Object.assign({}, player.baseStats);
            metadata.allocations = {};
            metadata.boosters = [];
            metadata.progression = false;
            return metadata;
        };
        var updateStaticCompareButton = function () {
            if (!heroCompareButton || !window.PesdbCompare) return;
            var existing = window.PesdbCompare.findBuild(staticCompareBuild());
            heroCompareButton.textContent = existing
                ? tr('efootball.player.remove_compare', {}, 'Remove player from Compare')
                : tr('efootball.player.add_compare', {}, 'Add player to Compare');
        };
        if (heroCompareButton) {
            heroCompareButton.addEventListener('click', function () {
                if (!window.PesdbCompare) return;
                var build = staticCompareBuild();
                var existing = window.PesdbCompare.findBuild(build);
                var result = existing ? window.PesdbCompare.remove(existing.key) : window.PesdbCompare.add(build);
                if (result === null || (result && result.status === 'error')) {
                    showCompareFeedback(heroCompareFeedback, 'This player could not be saved in your browser.', 'is-warning');
                } else if (existing) {
                    showCompareFeedback(heroCompareFeedback, 'Player removed from Compare.', 'is-success');
                } else if (result.status === 'full') {
                    showCompareFeedback(heroCompareFeedback, 'Your compare list is full. Remove a player before adding another.', 'is-warning');
                } else {
                    showCompareFeedback(heroCompareFeedback, 'Player added to Compare (' + result.count + '/' + window.PesdbCompare.maxItems + ').', 'is-success');
                }
                updateStaticCompareButton();
            });
        }
        if (window.PesdbCompare) {
            window.PesdbCompare.subscribe(updateStaticCompareButton);
            updateStaticCompareButton();
        }
        return;
    }

    function activeCategoryKeys() {
        return allCategoryKeys.filter(function (key) {
            return selectedPosition === 0 || key.indexOf('gk_') !== 0;
        });
    }

    function positionLabel(position) {
        return player.positions && player.positions[position] !== undefined
            ? String(player.positions[position])
            : '';
    }

    function readMaxLevel() {
        var value = Math.floor(Number(maxLevelInput.value));
        if (!Number.isFinite(value)) value = player.maxLevel;
        return Math.max(1, Math.min(Number.MAX_SAFE_INTEGER, value));
    }

    function availablePoints() {
        return (readMaxLevel() - 1) * 2;
    }

    function allocationCost(value) {
        value = Math.max(0, Math.floor(value));
        var completeGroups = Math.floor(value / 4);
        var remainder = value % 4;
        return (completeGroups + 1) * (2 * completeGroups + remainder);
    }

    function nextAllocationCost(value) {
        return Math.floor(Math.max(0, value) / 4) + 1;
    }

    function usedPoints(currentAllocations) {
        currentAllocations = currentAllocations || allocations;
        return activeCategoryKeys().reduce(function (total, key) {
            return total + allocationCost(currentAllocations[key]);
        }, 0);
    }

    function applyActivePlayerBoosters(stats) {
        (player.boosters || []).forEach(function (booster) {
            if (!activeBoosters[String(booster.slot)]) return;
            Object.keys(booster.stats || {}).forEach(function (stat) {
                if (stats[stat] === undefined) return;
                stats[stat] += Number(booster.stats[stat]);
            });
        });
        return stats;
    }

    function applyManagerProficiency(stats) {
        if (!managerActive || !selectedManager || !managerConfig) return stats;
        var minimum = Number(managerConfig.proficiencyMinimum);
        var maximum = Number(managerConfig.proficiencyMaximum);
        var proficiency = Math.min(maximum, Math.max(minimum, Number(selectedManager.proficiency)));
        var thresholds = managerConfig.proficiencyThresholds && managerConfig.proficiencyThresholds[String(proficiency)];
        if (!Array.isArray(thresholds)) return stats;
        Object.keys(stats).forEach(function (stat) {
            var initialValue = Number(stats[stat]);
            var increase = thresholds.reduce(function (total, threshold) {
                return total + (initialValue >= Number(threshold) ? 1 : 0);
            }, 0);
            stats[stat] = Math.min(99, initialValue + increase);
        });
        return stats;
    }

    function applyManagerBoosters(stats) {
        if (!managerActive || !selectedManager) return stats;
        (selectedManager.boosters || []).forEach(function (booster) {
            if (!booster || stats[booster.key] === undefined) return;
            stats[booster.key] += Number(booster.add) || 0;
        });
        return stats;
    }

    function activeBoosterStats() {
        var stats = {};
        (player.boosters || []).forEach(function (booster) {
            if (!activeBoosters[String(booster.slot)]) return;
            Object.keys(booster.stats || {}).forEach(function (stat) {
                stats[stat] = true;
            });
        });
        if (managerActive && selectedManager) {
            (selectedManager.boosters || []).forEach(function (booster) {
                if (booster && booster.key) stats[booster.key] = true;
            });
        }
        return stats;
    }

    function statsFor(currentAllocations) {
        var stats = Object.assign({}, player.baseStats);
        activeCategoryKeys().forEach(function (key) {
            var amount = currentAllocations[key];
            Object.keys(categoryDefinitions[key].stats || {}).forEach(function (stat) {
                stats[stat] = Math.min(99, stats[stat] + amount);
            });
        });
        applyManagerProficiency(stats);
        applyActivePlayerBoosters(stats);
        return applyManagerBoosters(stats);
    }

    function rawOverall(stats) {
        var position = selectedPosition;
        var total = (player.height - 136) * positionWeights.height[position];
        Object.keys(player.baseStats).forEach(function (stat) {
            total += (stats[stat] - 25) * positionWeights[stat][position];
        });
        var weakFootRating = Math.floor(59 * player.weakFootAccuracy / 3 + 40);
        total += (weakFootRating - 25) * 4 + 500;
        return total / 1000;
    }

    function ratingClass(field, value) {
        var presentations = player.numericPresentations;
        var scale = presentations && presentations.fields && presentations.fields[field];
        var thresholds = scale && presentations.scales ? presentations.scales[scale] : null;
        if (!Array.isArray(thresholds)) return '';
        for (var index = 0; index < thresholds.length; index += 1) {
            if (Number(value) >= Number(thresholds[index].minimum)) return String(thresholds[index].class || '');
        }
        return '';
    }

    function updateRatingColor(element, field, value) {
        if (!element) return;
        element.classList.remove('rating-elite', 'rating-high', 'rating-good', 'rating-average', 'rating-low');
        var className = ratingClass(field, value);
        if (className) element.classList.add('stat-rating', className);
    }

    function updateStatElements(stats) {
        var boosterStats = activeBoosterStats();
        document.querySelectorAll('.progression-abilities [data-stat-value]').forEach(function (element) {
            var stat = element.getAttribute('data-stat-value');
            var value = stats[stat];
            element.textContent = String(value);
            updateRatingColor(element, stat, value);
            element.classList.toggle('has-booster-increase', boosterStats[stat] === true);
        });
    }

    function canIncrease(key, used, available) {
        var cost = nextAllocationCost(allocations[key]);
        return Number.isFinite(cost) && used <= available && used + cost <= available;
    }

    function optimizeAllocations(startAllocations, available) {
        var optimized = Object.assign({}, startAllocations);
        if (usedPoints(optimized) > available) return optimized;

        while (usedPoints(optimized) < available) {
            var currentStats = statsFor(optimized);
            var currentRawOverall = rawOverall(currentStats);
            var currentUsed = usedPoints(optimized);
            var bestKey = null;
            var bestGain = -1;

            activeCategoryKeys().forEach(function (key) {
                var cost = nextAllocationCost(optimized[key]);
                if (!Number.isFinite(cost) || currentUsed + cost > available) return;
                var testAllocations = Object.assign({}, optimized);
                testAllocations[key] += 1;
                var gain = (rawOverall(statsFor(testAllocations)) - currentRawOverall) / cost;
                if (gain > bestGain) {
                    bestGain = gain;
                    bestKey = key;
                }
            });

            if (bestKey === null) break;
            optimized[bestKey] += 1;
        }
        return optimized;
    }

    function maximumOverall(available) {
        var emptyAllocations = {};
        allCategoryKeys.forEach(function (key) { emptyAllocations[key] = 0; });
        var optimized = optimizeAllocations(emptyAllocations, available);
        return Math.floor(rawOverall(statsFor(optimized)));
    }

    function render() {
        hideCompareFeedback();

        var available = availablePoints();
        var used = usedPoints();
        var remaining = available - used;
        var stats = statsFor(allocations);
        var overall = Math.floor(rawOverall(stats));
        var maxOverall = maximumOverall(available);
        var visibleCategoryKeys = activeCategoryKeys();
        currentOverall = overall;
        currentMaxOverall = maxOverall;
        currentStats = Object.assign({}, stats);

        positionResetButton.hidden = selectedPosition === player.position;
        maxLevelResetButton.hidden = readMaxLevel() === player.maxLevel;

        usedOutput.textContent = String(used);
        remainingOutput.textContent = String(remaining);
        remainingOutput.classList.toggle('is-over-budget', remaining < 0);
        updateCompareButtons();
        overallOutputs.forEach(function (output) { output.textContent = String(overall); });
        // Printed card overlays stay white, like the source card images.
        if (cardPositionOutput) cardPositionOutput.textContent = positionLabel(selectedPosition);
        if (heroOverallOutput && activePanel === 'progression') heroOverallOutput.textContent = String(overall);
        if (heroMaxOutput && activePanel === 'progression') heroMaxOutput.textContent = String(maxOverall);
        if (heroPositionOutput && activePanel === 'progression') heroPositionOutput.textContent = positionLabel(selectedPosition);
        updateStatElements(stats);

        allCategoryKeys.forEach(function (key) {
            var row = categoryContainer.querySelector('[data-progression-category="' + key + '"]');
            if (!row) return;
            var active = visibleCategoryKeys.indexOf(key) !== -1;
            row.hidden = !active;
            var value = allocations[key];
            var nextCost = nextAllocationCost(value);
            row.querySelector('[data-allocation-value]').textContent = String(value);
            row.querySelector('[data-allocation-cost]').textContent = Number.isFinite(nextCost)
                ? tr('efootball.player.next_points', {points: nextCost}, 'Next: ' + nextCost)
                : tr('efootball.player.maximum_reached', {}, 'Maximum reached');
            row.querySelector('[data-allocation-decrease]').disabled = !active || value === 0;
            row.querySelector('[data-allocation-increase]').disabled = !active || !canIncrease(key, used, available);
        });

        if (remaining < 0) {
            warning.textContent = tr('efootball.player.over_budget', {
                points: Math.abs(remaining),
                unit: Math.abs(remaining) === 1 ? 'pt' : 'pts'
            }, 'This build uses ' + Math.abs(remaining) + ' more progression points than the selected level allows.');
            warning.hidden = false;
        } else if (statusMessage !== '') {
            warning.textContent = statusMessage;
            warning.hidden = false;
        } else {
            warning.hidden = true;
            warning.textContent = '';
        }
        maxButton.disabled = remaining <= 0;
    }

    function createCategoryRow(key) {
        var definition = categoryDefinitions[key];
        var row = document.createElement('div');
        row.className = 'progression-category';
        row.setAttribute('data-progression-category', key);

        var copy = document.createElement('div');
        copy.className = 'progression-category-copy';
        var label = document.createElement('strong');
        label.textContent = definition.label;
        var affected = document.createElement('span');
        affected.textContent = Object.keys(definition.stats || {}).map(function (stat) {
            return definition.stats[stat];
        }).join(', ');
        copy.appendChild(label);
        copy.appendChild(affected);

        var controls = document.createElement('div');
        controls.className = 'progression-stepper';
        var decrease = document.createElement('button');
        decrease.type = 'button';
        decrease.textContent = '−';
        decrease.setAttribute('data-allocation-decrease', '');
        decrease.setAttribute('aria-label', 'Decrease ' + definition.label);
        var value = document.createElement('strong');
        value.textContent = '0';
        value.setAttribute('data-allocation-value', '');
        var increase = document.createElement('button');
        increase.type = 'button';
        increase.textContent = '+';
        increase.setAttribute('data-allocation-increase', '');
        increase.setAttribute('aria-label', 'Increase ' + definition.label);
        controls.appendChild(decrease);
        controls.appendChild(value);
        controls.appendChild(increase);

        var cost = document.createElement('span');
        cost.className = 'progression-next-cost';
        cost.setAttribute('data-allocation-cost', '');
        row.appendChild(copy);
        row.appendChild(controls);
        row.appendChild(cost);

        decrease.addEventListener('click', function () {
            if (allocations[key] > 0) allocations[key] -= 1;
            statusMessage = '';
            render();
        });
        increase.addEventListener('click', function () {
            if (canIncrease(key, usedPoints(), availablePoints())) allocations[key] += 1;
            statusMessage = '';
            render();
        });
        return row;
    }

    allCategoryKeys.forEach(function (key) {
        categoryContainer.appendChild(createCategoryRow(key));
    });

    function completeRemainingPoints() {
        statusMessage = '';
        var available = availablePoints();
        if (usedPoints() > available) {
            render();
            return;
        }

        var optimized = optimizeAllocations(allocations, available);
        allCategoryKeys.forEach(function (key) { allocations[key] = optimized[key]; });

        if (usedPoints() < available) {
            statusMessage = 'The remaining points cannot be spent at the current allocation costs.';
        }
        render();
    }

    maxButton.addEventListener('click', completeRemainingPoints);
    resetButton.addEventListener('click', function () {
        allCategoryKeys.forEach(function (key) { allocations[key] = 0; });
        selectedPosition = player.position;
        positionInput.value = String(player.position);
        maxLevelInput.value = String(player.maxLevel);
        selectedManager = null;
        managerActive = false;
        updateManagerUi();
        statusMessage = '';
        render();
    });
    positionInput.addEventListener('change', function () {
        var position = Math.floor(Number(positionInput.value));
        selectedPosition = positionWeights.height[position] !== undefined ? position : player.position;
        positionInput.value = String(selectedPosition);
        statusMessage = '';
        render();
    });
    positionResetButton.addEventListener('click', function () {
        selectedPosition = player.position;
        positionInput.value = String(player.position);
        statusMessage = '';
        render();
    });
    maxLevelResetButton.addEventListener('click', function () {
        maxLevelInput.value = String(player.maxLevel);
        statusMessage = '';
        render();
    });
    maxLevelInput.addEventListener('input', function () {
        statusMessage = '';
        render();
    });
    maxLevelInput.addEventListener('change', function () {
        maxLevelInput.value = String(readMaxLevel());
        render();
    });

    function boosterForSlot(slot) {
        return (player.boosters || []).find(function (booster) {
            return String(booster.slot) === String(slot);
        });
    }

    function updateBoosterToggle(button, active) {
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
        var selector = button.closest('.progression-booster-selector');
        if (selector) {
            button.textContent = active ? tr('common.on', {}, 'On') : tr('common.off', {}, 'Off');
            selector.classList.toggle('is-active', active);
        }
    }

    document.querySelectorAll('[data-booster-select]').forEach(function (select) {
        select.addEventListener('change', function () {
            var slot = select.getAttribute('data-booster-select');
            var booster = boosterForSlot(slot);
            if (!booster) return;
            var selectedId = Number(select.value);
            var selectedBooster = (booster.options || []).find(function (option) {
                return Number(option.id) === selectedId;
            });
            var selector = select.closest('.progression-booster-selector');
            var toggle = selector.querySelector('[data-booster-toggle]');
            var summary = selector.querySelector('[data-booster-selected-summary]');

            if (selectedBooster) {
                booster.id = selectedBooster.id;
                booster.name = selectedBooster.name;
                booster.stats = Object.assign({}, selectedBooster.stats);
                activeBoosters[slot] = true;
                toggle.disabled = false;
                updateBoosterToggle(toggle, true);
                summary.textContent = selectedBooster.summary || '';
            } else {
                booster.stats = {};
                activeBoosters[slot] = false;
                toggle.disabled = true;
                updateBoosterToggle(toggle, false);
                summary.textContent = tr('efootball.player.no_booster', {}, 'No booster selected');
            }
            statusMessage = '';
            render();
        });
    });

    document.querySelectorAll('[data-booster-toggle]').forEach(function (button) {
        button.addEventListener('click', function () {
            var slot = button.getAttribute('data-booster-toggle');
            activeBoosters[slot] = !activeBoosters[slot];
            updateBoosterToggle(button, activeBoosters[slot]);
            statusMessage = '';
            render();
        });
    });

    function managerLabel(key, fallback) {
        return managerConfig && managerConfig.labels && managerConfig.labels[key]
            ? String(managerConfig.labels[key])
            : fallback;
    }

    function managerBoosterSummary(manager) {
        var boosters = manager && Array.isArray(manager.boosters) ? manager.boosters : [];
        if (!boosters.length) return managerLabel('noBoosters', 'No boosters');
        return boosters.map(function (booster) {
            return String(booster.label) + ' +' + String(booster.add);
        }).join(', ');
    }

    function normalizeManager(manager) {
        if (!manager || typeof manager !== 'object') return null;
        var id = manager.id === undefined || manager.id === null ? '' : String(manager.id);
        var label = manager.label === undefined || manager.label === null ? '' : String(manager.label);
        var proficiency = Math.floor(Number(manager.proficiency));
        if (!/^\d+$/.test(id) || label === '' || !Number.isFinite(proficiency)) return null;
        return {
            id: id,
            label: label,
            search_names: Array.isArray(manager.search_names) ? manager.search_names.map(String) : [label],
            proficiency: proficiency,
            boosters: (Array.isArray(manager.boosters) ? manager.boosters : []).filter(function (booster) {
                return booster && typeof booster === 'object' && booster.key && booster.label;
            }).slice(0, 2).map(function (booster) {
                return { key: String(booster.key), label: String(booster.label), add: Number(booster.add) || 1 };
            })
        };
    }

    function updateManagerUi() {
        if (!managerConfig || !managerSelector || !managerToggle) return;
        var hasManager = selectedManager !== null;
        managerToggle.disabled = !hasManager;
        updateBoosterToggle(managerToggle, hasManager && managerActive);
        if (managerSelectedName) {
            managerSelectedName.textContent = hasManager ? selectedManager.label : managerLabel('choose', 'Choose a Manager');
        }
        if (managerSelectedProficiency) {
            managerSelectedProficiency.hidden = !hasManager;
            managerSelectedProficiency.textContent = hasManager ? String(selectedManager.proficiency) : '';
        }
        if (managerSelectedSummary) {
            managerSelectedSummary.textContent = hasManager
                ? managerBoosterSummary(selectedManager)
                : managerLabel('noSelection', 'No manager selected');
        }
    }

    function managerStatusText(template, values) {
        return Object.keys(values).reduce(function (text, key) {
            return text.replace('{' + key + '}', String(values[key]));
        }, String(template));
    }

    function loadManagers() {
        if (managerCatalog) return Promise.resolve(managerCatalog);
        if (managerCatalogPromise) return managerCatalogPromise;
        managerCatalogPromise = window.fetch(String(managerConfig.endpoint), {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' }
        }).then(function (response) {
            if (!response.ok) throw new Error('Manager catalog request failed.');
            return response.json();
        }).then(function (response) {
            managerCatalog = (response && Array.isArray(response.items) ? response.items : []).map(normalizeManager).filter(Boolean);
            return managerCatalog;
        }).catch(function (error) {
            managerCatalogPromise = null;
            throw error;
        });
        return managerCatalogPromise;
    }

    function managerSearchMatches(query) {
        if (!managerCatalog) return [];
        query = String(query || '').trim();
        if (query === '') return managerCatalog.slice();
        if (/^\d+$/.test(query)) {
            var exact = managerCatalog.filter(function (manager) { return manager.id === query; });
            return exact.length ? exact : managerCatalog.filter(function (manager) { return manager.id.indexOf(query) !== -1; });
        }
        var normalizedQuery = query.toLocaleLowerCase();
        return managerCatalog.filter(function (manager) {
            return manager.search_names.some(function (name) {
                return String(name).toLocaleLowerCase().indexOf(normalizedQuery) !== -1;
            });
        });
    }

    function renderManagerOptions() {
        if (!managerOptions || !managerStatus) return;
        var matches = managerSearchMatches(managerSearch ? managerSearch.value : '');
        var limit = Math.max(1, Math.floor(Number(managerConfig.maximumRenderedResults)) || 200);
        var visible = matches.slice(0, limit);
        managerOptions.textContent = '';
        visible.forEach(function (manager) {
            var button = document.createElement('button');
            button.type = 'button';
            button.setAttribute('data-manager-id', manager.id);
            button.setAttribute('aria-selected', selectedManager && selectedManager.id === manager.id ? 'true' : 'false');
            var heading = document.createElement('span');
            var name = document.createElement('strong');
            name.textContent = manager.label;
            var proficiency = document.createElement('b');
            proficiency.textContent = String(manager.proficiency);
            heading.appendChild(name);
            heading.appendChild(proficiency);
            var boosters = document.createElement('small');
            boosters.textContent = managerBoosterSummary(manager);
            button.appendChild(heading);
            button.appendChild(boosters);
            button.addEventListener('click', function () {
                selectedManager = manager;
                managerActive = true;
                updateManagerUi();
                closeManagerDialog();
                statusMessage = '';
                render();
            });
            managerOptions.appendChild(button);
        });
        if (!matches.length) {
            managerStatus.textContent = managerLabel('empty', 'No managers found.');
        } else if (matches.length > visible.length) {
            managerStatus.textContent = managerStatusText(managerLabel('limitedResults', 'Showing the first {shown} of {total} managers.'), {
                shown: visible.length,
                total: matches.length
            });
        } else {
            managerStatus.textContent = managerStatusText(managerLabel('results', '{total} managers'), { total: matches.length });
        }
    }

    function closeManagerDialog() {
        if (!managerDialog) return;
        managerDialog.hidden = true;
        document.querySelectorAll('[data-manager-dialog-close]').forEach(function (element) { element.hidden = true; });
        document.body.classList.remove('progression-manager-open');
        if (managerDialogTrigger) managerDialogTrigger.focus();
    }

    function openManagerDialog() {
        if (!managerConfig || !managerDialog) return;
        managerDialog.hidden = false;
        document.querySelectorAll('[data-manager-dialog-close]').forEach(function (element) { element.hidden = false; });
        document.body.classList.add('progression-manager-open');
        if (managerSearch) managerSearch.value = '';
        if (managerOptions) managerOptions.textContent = '';
        if (managerStatus) managerStatus.textContent = managerLabel('loading', 'Loading managers...');
        loadManagers().then(function () {
            renderManagerOptions();
        }).catch(function () {
            if (managerStatus) managerStatus.textContent = managerLabel('error', 'Managers are temporarily unavailable.');
        });
    }

    if (managerToggle) {
        managerToggle.addEventListener('click', function () {
            if (!selectedManager) return;
            managerActive = !managerActive;
            updateManagerUi();
            statusMessage = '';
            render();
        });
    }
    if (managerDialogTrigger) managerDialogTrigger.addEventListener('click', openManagerDialog);
    document.querySelectorAll('[data-manager-dialog-close]').forEach(function (button) {
        button.addEventListener('click', closeManagerDialog);
    });
    if (managerSearch) managerSearch.addEventListener('input', renderManagerOptions);
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && managerDialog && !managerDialog.hidden) closeManagerDialog();
    });
    updateManagerUi();

    function compareBoosterState(useCurrentState) {
        return (player.boosters || []).map(function (booster) {
            return {
                slot: booster.slot,
                id: booster.id,
                name: booster.name,
                active: useCurrentState === true && activeBoosters[String(booster.slot)] === true,
                stats: Object.assign({}, booster.stats || {})
            };
        });
    }

    function compareManagerState() {
        if (!managerActive || !selectedManager) return null;
        return {
            id: selectedManager.id,
            label: selectedManager.label,
            proficiency: selectedManager.proficiency,
            boosters: (selectedManager.boosters || []).map(function (booster) {
                return { key: booster.key, label: booster.label, add: booster.add };
            })
        };
    }

    function baseCompareBuild() {
        var metadata = player.compare ? JSON.parse(JSON.stringify(player.compare)) : {};
        var baseAllocations = {};
        allCategoryKeys.forEach(function (key) { baseAllocations[key] = 0; });
        var baseMaxLevel = Math.max(1, Math.floor(Number(player.maxLevel) || 1));
        metadata.position = player.position;
        metadata.positionLabel = positionLabel(player.position);
        metadata.maxLevel = baseMaxLevel;
        metadata.usedPoints = 0;
        metadata.availablePoints = (baseMaxLevel - 1) * 2;
        metadata.overall = player.baseOverall;
        metadata.maxOverall = player.databaseMaxOverall;
        metadata.stats = compareStats(player.baseStats);
        metadata.baseStats = Object.assign({}, player.baseStats);
        metadata.allocations = baseAllocations;
        metadata.boosters = compareBoosterState(false);
        delete metadata.manager;
        metadata.progression = false;
        return metadata;
    }

    function currentCompareBuild() {
        var metadata = player.compare ? JSON.parse(JSON.stringify(player.compare)) : {};
        metadata.position = selectedPosition;
        metadata.positionLabel = positionLabel(selectedPosition);
        metadata.maxLevel = readMaxLevel();
        metadata.usedPoints = usedPoints();
        metadata.availablePoints = availablePoints();
        metadata.overall = currentOverall;
        metadata.maxOverall = currentMaxOverall;
        metadata.stats = compareStats(currentStats);
        metadata.baseStats = Object.assign({}, player.baseStats);
        metadata.allocations = Object.assign({}, allocations);
        metadata.boosters = compareBoosterState(true);
        var manager = compareManagerState();
        if (manager) metadata.manager = manager;
        else delete metadata.manager;
        metadata.progression = true;
        return metadata;
    }

    function setCompareEditMode(key) {
        editingCompareKey = key ? String(key) : '';
        if (compareEditingNotice) compareEditingNotice.hidden = editingCompareKey === '';
        updateCompareButtons();
    }

    function updateCompareButtons() {
        var buildAction = compareAction(false);
        var overBudget = usedPoints() > availablePoints();
        if (addCompareButton) {
            addCompareButton.textContent = compareActionLabel(buildAction, false);
            addCompareButton.disabled = buildAction.type !== 'remove' && overBudget;
        }
        if (heroCompareButton) {
            var basePlayer = activePanel === 'overview';
            var heroAction = basePlayer ? compareAction(true) : buildAction;
            heroCompareButton.textContent = compareActionLabel(heroAction, basePlayer);
            heroCompareButton.disabled = !basePlayer && heroAction.type !== 'remove' && overBudget;
        }
    }

    function compareAction(basePlayer) {
        // Editing replaces the original entry rather than toggling a different build.
        if (!basePlayer && editingCompareKey) return { type: 'update' };
        var api = window.PesdbCompare;
        var build = basePlayer ? baseCompareBuild() : currentCompareBuild();
        var existing = api && api.findBuild ? api.findBuild(build) : null;
        return existing ? { type: 'remove', item: existing } : { type: 'add' };
    }

    function compareActionLabel(action, basePlayer) {
        if (action.type === 'update') return tr('efootball.player.update_build_compare', {}, 'Update build in Compare');
        if (action.type === 'remove') {
            return tr('efootball.player.remove_compare', {}, basePlayer ? 'Remove player from Compare' : 'Remove current build from Compare');
        }
        return basePlayer
            ? tr('efootball.player.add_compare', {}, 'Add player to Compare')
            : tr('efootball.player.add_build_compare', {}, 'Add current build to Compare');
    }

    function hideCompareFeedback() {
        if (compareFeedback) compareFeedback.hidden = true;
        if (heroCompareFeedback) heroCompareFeedback.hidden = true;
    }

    function showCompareFeedback(target, message, className) {
        hideCompareFeedback();
        if (!target) return;
        target.hidden = false;
        target.textContent = message;
        target.className = 'progression-compare-feedback' + (className ? ' ' + className : '');
    }

    function saveCompareBuild(basePlayer, feedbackTarget) {
        var api = window.PesdbCompare;
        var action = compareAction(basePlayer);
        if (action.type === 'remove') {
            var remaining = api.remove(action.item.key);
            if (remaining === null) {
                showCompareFeedback(feedbackTarget, 'This build could not be removed from your browser.', 'is-warning');
                return;
            }
            if (editingCompareKey === action.item.key) setCompareEditMode('');
            updateCompareButtons();
            showCompareFeedback(feedbackTarget, (basePlayer ? 'Player' : 'Build') + ' removed from Compare (' + remaining.length + '/' + api.maxItems + ').', 'is-success');
            return;
        }
        if (!basePlayer && usedPoints() > availablePoints()) return;
        var build = basePlayer ? baseCompareBuild() : currentCompareBuild();
        var result = api
            ? (!basePlayer && editingCompareKey ? api.update(editingCompareKey, build) : api.add(build))
            : { status: 'error' };
        if (result.status === 'updated') {
            setCompareEditMode(result.item.key);
            showCompareFeedback(feedbackTarget, 'Build updated in Compare (' + result.count + '/' + api.maxItems + ').', 'is-success');
            return;
        }
        if (result.status === 'added') {
            showCompareFeedback(feedbackTarget, 'Build added to Compare (' + result.count + '/' + api.maxItems + ').', 'is-success');
        } else if (result.status === 'exists') {
            showCompareFeedback(feedbackTarget, 'This build is already in your compare list.');
        } else if (result.status === 'duplicate') {
            showCompareFeedback(feedbackTarget, 'Another identical build is already in your compare list.', 'is-warning');
        } else if (result.status === 'full') {
            showCompareFeedback(feedbackTarget, 'Your compare list is full. Remove a build before adding another.', 'is-warning');
        } else if (result.status === 'missing') {
            setCompareEditMode('');
            showCompareFeedback(feedbackTarget, 'This build is no longer in your compare list. You can add it as a new build.', 'is-warning');
        } else {
            showCompareFeedback(feedbackTarget, 'This build could not be saved in your browser.', 'is-warning');
        }
    }

    if (addCompareButton) {
        addCompareButton.addEventListener('click', function () {
            saveCompareBuild(false, compareFeedback);
        });
    }
    if (heroCompareButton) {
        heroCompareButton.addEventListener('click', function () {
            saveCompareBuild(activePanel === 'overview', heroCompareFeedback);
        });
    }

    if (cancelCompareEditButton) {
        cancelCompareEditButton.addEventListener('click', function () {
            setCompareEditMode('');
            hideCompareFeedback();
        });
    }

    function restoreCompareBuild() {
        var api = window.PesdbCompare;
        if (!api) return false;
        var saved = api.consumeEditItem();
        if (!saved || String(saved.playerId) !== String(player.compare && player.compare.playerId)) return false;
        setCompareEditMode(saved.key);

        var savedPosition = Math.floor(Number(saved.position));
        selectedPosition = positionWeights.height[savedPosition] !== undefined ? savedPosition : player.position;
        positionInput.value = String(selectedPosition);
        maxLevelInput.value = String(Math.max(1, Math.floor(Number(saved.maxLevel) || player.maxLevel)));
        allCategoryKeys.forEach(function (key) {
            var value = saved.allocations && Number(saved.allocations[key]);
            allocations[key] = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
        });

        (saved.boosters || []).forEach(function (savedBooster) {
            var slot = String(savedBooster.slot);
            var booster = boosterForSlot(slot);
            if (!booster) return;
            if (booster.selectable) {
                var option = (booster.options || []).find(function (candidate) { return Number(candidate.id) === Number(savedBooster.id); });
                var select = document.querySelector('[data-booster-select="' + slot + '"]');
                var toggle = document.querySelector('[data-booster-toggle="' + slot + '"]');
                var summary = document.querySelector('[data-booster-selector="' + slot + '"] [data-booster-selected-summary]');
                if (option && select && toggle) {
                    booster.id = option.id;
                    booster.name = option.name;
                    booster.stats = Object.assign({}, option.stats);
                    select.value = String(option.id);
                    toggle.disabled = false;
                    if (summary) summary.textContent = option.summary || '';
                }
            }
            activeBoosters[slot] = savedBooster.active === true;
            var button = document.querySelector('[data-booster-toggle="' + slot + '"]');
            if (button) updateBoosterToggle(button, activeBoosters[slot]);
        });
        var savedManager = normalizeManager(saved.manager);
        if (savedManager) {
            selectedManager = savedManager;
            managerActive = true;
            updateManagerUi();
        }
        return true;
    }

    currentStats = statsFor(allocations);
    currentOverall = Math.floor(rawOverall(currentStats));
    currentMaxOverall = maximumOverall(availablePoints());
    var restoredCompareBuild = restoreCompareBuild();

    if (window.PesdbCompare) {
        window.PesdbCompare.subscribe(function (items) {
            // A removed edit target must not leave an unusable Update button behind.
            if (editingCompareKey && !items.some(function (item) { return item.key === editingCompareKey; })) {
                editingCompareKey = '';
                if (compareEditingNotice) compareEditingNotice.hidden = true;
            }
            hideCompareFeedback();
            updateCompareButtons();
        });
    }

    var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-player-tab]'));
    var panels = document.querySelectorAll('[data-player-panel]');
    function updateCardMode(target) {
        activePanel = target;
        hideCompareFeedback();
        updateCompareButtons();
        var progressionMode = target === 'progression';
        if (cardImage) {
            cardImage.src = cardImage.getAttribute(progressionMode ? 'data-progression-src' : 'data-overview-src');
        }
        if (cardOverlay) {
            if (progressionMode) cardOverlay.removeAttribute('hidden');
            else cardOverlay.setAttribute('hidden', '');
        }
        if (heroOverallOutput) {
            heroOverallOutput.textContent = String(progressionMode ? currentOverall : player.baseOverall);
        }
        if (heroMaxOutput) {
            heroMaxOutput.textContent = String(progressionMode ? currentMaxOverall : player.databaseMaxOverall);
        }
        if (heroPositionOutput) {
            heroPositionOutput.textContent = progressionMode ? positionLabel(selectedPosition) : positionLabel(player.position);
        }
    }
    function activateTab(tab) {
        var target = tab.getAttribute('data-player-tab');
        tabs.forEach(function (button) {
            var active = button === tab;
            button.setAttribute('aria-selected', active ? 'true' : 'false');
            button.tabIndex = active ? 0 : -1;
        });
        panels.forEach(function (panel) {
            panel.hidden = panel.getAttribute('data-player-panel') !== target;
        });
        updateCardMode(target);
    }
    tabs.forEach(function (tab, index) {
        tab.addEventListener('click', function () { activateTab(tab); });
        tab.addEventListener('keydown', function (event) {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            var direction = event.key === 'ArrowRight' ? 1 : -1;
            var nextTab = tabs[(index + direction + tabs.length) % tabs.length];
            activateTab(nextTab);
            nextTab.focus();
        });
    });

    render();
    if (restoredCompareBuild || window.location.hash === '#progression') {
        var progressionTab = document.querySelector('[data-player-tab="progression"]');
        if (progressionTab) activateTab(progressionTab);
    }
}());
